"""Train an experimental small position value network and opening policy, isolated from the production engine."""
import numpy as np,sys,json,cshogi as cs,pathlib,collections,time
rng=np.random.default_rng(46)
dest=pathlib.Path(sys.argv[2]);dest.mkdir(parents=True,exist_ok=False)
games=sorted(map(json.loads,open(sys.argv[1])),key=lambda r:r['i'])
xs=[];ys=[];holdout=[];book=collections.defaultdict(lambda:collections.defaultdict(list))
for g in games:
 b=cs.Board()
 for k,u in enumerate(g['moves']):
  if k>=g['prefix']:
   y=g['score'] if k%2==g['i']%2 else 1-g['score']
   if k<20 and g['i']%10>1:book[b.sfen()][u].append(y)
   if (k-g['prefix'])%3==0:
    x=np.zeros(14*2*81+15,dtype='float32')
    for i,p in enumerate(b.pieces):
     if p:x[(p//16*14+p%16-1)*81+i]=1
    x[-15:]=[*b.pieces_in_hand[0],*b.pieces_in_hand[1],b.turn]
    cp=g['rows'][k-g['prefix']][0] or 0
    v=(.65*y+.35/(1+np.exp(-cp/650)))
    xs.append(x);ys.append(v if b.turn==0 else 1-v);holdout.append(g['i']%10<2)
  b.push_usi(u)
X=np.stack(xs);Y=np.array(ys,dtype='float32')[:,None];holdout=np.array(holdout)
weights=[rng.normal(0,.05,(X.shape[1],32)).astype('f'),np.zeros(32,dtype='f'),rng.normal(0,.04,(32,1)).astype('f'),np.zeros(1,dtype='f')]
def forward(x):
 w,b,h,c=weights;f=np.tanh(x@w+b);return f,1/(1+np.exp(-(f@h+c)))
def loss():
 v=forward(X[holdout])[1];return float(np.mean((Y[holdout]-v)**2))
report={'games':len(games),'positions':len(X),'before':loss(),'epochs':[]}
for epoch in range(10):
 a=rng.permutation(np.where(~holdout)[0])
 for i in range(0,len(a),256):
  idx=a[i:i+256];x=X[idx];z,v=forward(x);dy=(v-Y[idx])/len(idx)
  dz=(dy@weights[2].T)*(1-z*z)
  for w,d in zip(weights,[x.T@dz,dz.sum(0),z.T@dy,dy.sum(0)]):w-=.22*d
 report['epochs'].append(loss())
np.savez_compressed(dest/'candidate.npz',*weights)
entries={s:{u:round(80*(sum(a)-len(a)/2)/(len(a)+12)) for u,a in moves.items() if len(a)>=2} for s,moves in book.items()}
(dest/'book.json').write_text(json.dumps({s:a for s,a in entries.items() if len(a)>0}))
(dest/'metrics.json').write_text(json.dumps(report,indent=2));print(report)
