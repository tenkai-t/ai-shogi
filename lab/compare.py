"""Compare snapshots on a held-out paired opening subset. No automatic promotion."""
import sys,numpy as np,json,cshogi as cs
def load(path):
 arrays=np.load(path+'/candidate.npz',allow_pickle=False)
 return [arrays['arr_'+str(i)] for i in range(4)]
def score(model,b):
 w,bias,v,c=model
 t=bias.copy()
 for i,p in enumerate(b.pieces):
  if p:t+=w[(p//16*14+p%16-1)*81+i]
 t+=np.array([*b.pieces_in_hand[0],*b.pieces_in_hand[1],b.turn],dtype='f')@w[-15:]
 return float((np.tanh(t)@v+c)[0])
def choose(model,b):
 options=[]
 for m in b.legal_moves:
  b.push(m)
  val=score(model,b)*(1 if b.turn else -1)
  if b.is_game_over():val=1000
  if b.is_draw():val=0
  b.pop()
  options.append((val,m))
 return max(options)[1]
if __name__=='__main__':
 models=[load(m) for m in sys.argv[2:4]]
 for line in open(sys.argv[1]):
  g=json.loads(line)
  if g['i']%10>1:continue
  b=cs.Board()
  for u in g['moves'][:g['prefix']]:b.push_usi(u)
  moves=[];winner=None
  for i in range(300):
   if b.is_game_over():winner=(1-b.turn)^(g['i']%2);break
   if b.is_draw():break
   m=choose(models[b.turn^(g['i']%2)],b)
   b.push(m);moves.append(cs.move_to_usi(m))
  print(json.dumps(dict(i=g['i'],winner=winner,moves=moves)),flush=True)
