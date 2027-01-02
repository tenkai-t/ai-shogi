"""Pairwise imitation. Hold out both games of each validation pair."""
import cshogi as cs, numpy as np,random,sys,json,pathlib
val=[0,1,3,3,4.5,8,10,5.5,0,5.5,5.5,5.5,5.5,10.5,12]
def dist(a,b):return max(abs(a//9-b//9),abs(a%9-b%9))
def features(b,m):
 z=b.turn;d=cs.move_to(m);s=cs.move_from(m)
 drop=cs.move_is_drop(m);t=([1,2,3,4,7,5,6][cs.move_drop_hand_piece(m)] if drop else b.piece_type(s))
 promote=cs.move_is_promotion(m);cv=val[b.piece_type(d)]
 q=val[t+8*promote];my=b.king_square(z);their=b.king_square(1-z)
 b.push(m);check=b.is_check()
 take=any(cs.move_to(r)==d for r in b.legal_moves)
 b.pop()
 return [cv,int(cv>0),q-val[t],int(promote),int(drop),val[t],int(check),int(take),int(take)*q,int(take)*(cv-q),int(t==8),int(t==1),int(t in [5,6,13,14]),int(t in [4,7]),int(dist(d,my)<=1),int(dist(d,their)<=1),dist(d,their),dist(d,my),int(drop and check),int(drop)*q,int(check)*int(take),int(promote)*int(take),int(t in [4,7] and dist(d,my)<=1),int(not drop and dist(s,their)>dist(d,their)),int(t in [5,6,13,14] and take)]
def train():
 from sklearn.linear_model import LogisticRegression
 rng=random.Random(23);x=[];test=[];seen=set()
 for g in sorted(map(json.loads,open(sys.argv[1])),key=lambda t:t['i']):
  b=cs.Board()
  for j,u in enumerate(g['moves']):
   m=b.move_from_usi(u)
   if j>=g['prefix'] and j%2==g['i']%2:
    k=b.zobrist_hash()
    if k not in seen:
     seen.add(k);choices=[r for r in b.legal_moves if r!=m]
     if choices:
      a=np.array(features(b,m))
      for r in rng.sample(choices,min(3,len(choices))):
       (test if g['i']%10<2 else x).append(a-features(b,r))
   b.push(m)
 x=np.array(x);test=np.array(test)
 model=LogisticRegression(fit_intercept=False,max_iter=300)
 model.fit(np.r_[x,-x],np.r_[np.ones(len(x)),np.zeros(len(x))])
 w=model.coef_[0].round(6)
 metrics=dict(trainPairs=len(x),evalPairs=len(test),accuracy=float(np.mean((test@w)>0)))
 print(metrics,w)
 pathlib.Path('app/policy.mjs').write_text('export const coefficients='+json.dumps(w.tolist())+';\n')
 pathlib.Path('app/lab/v2/policy.json').write_text(json.dumps(metrics))
if __name__=='__main__':train()
