"""Paired model comparisons, equal one-ply, optional symmetric avoidance of visited positions."""
import numpy as np,sys,json,cshogi as cs
from policy import features
policy=np.array(json.loads(open('app/policy.mjs').read().split('=')[1].strip().strip(';')))
v1=np.load('app/lab/v1/candidate.npz')
w,bias,v,c=[v1['arr_'+str(i)] for i in range(4)]
plane=np.zeros((32,81,32))
for color in [0,1]:
 for t in range(1,15):
  for s in range(81):
   plane[t+16*color,s]=w[(color*14+t-1)*81+s]
hand=w[-15:-1]
tohand=[0,0,1,2,3,5,6,4,0,0,1,2,3,5,6]
def choose(b,model,seen):
 z=b.turn;pieces=b.pieces
 vec=plane[pieces,np.arange(81)].sum(axis=0)+np.array(b.pieces_in_hand).flatten()@hand+bias+w[-1]*(1-z)
 a=[];ms=[];repeat=[]
 for m in b.legal_moves:
  dest=cs.move_to(m);cap=pieces[dest]
  if cs.move_is_drop(m):
   h=cs.move_drop_hand_piece(m)
   t=[1,2,3,4,7,5,6][h]+16*z
   delta=plane[t,dest]-hand[h+7*z]
  else:
   s=cs.move_from(m);t=pieces[s]
   delta=plane[t+cs.move_is_promotion(m)*8,dest]-plane[t,s]
   if cap:delta+=hand[tohand[cap%16]+7*z]-plane[cap,dest]
  b.push(m);repeat.append(b.zobrist_hash() in seen);mate=b.is_check() and b.is_game_over();b.pop()
  if mate:return m
  a.append(delta if model else features(b,m));ms.append(m)
 vals=(np.tanh(np.array(a)+vec)@v).ravel()*(1-2*z) if model else np.array(a)@policy
 return ms[np.argmax(vals-np.array(repeat)*1e6)]
for g in sorted(map(json.loads,open(sys.argv[1])),key=lambda x:x['i']):
 i=g['i']
 if i%10>1:continue
 b=cs.Board();moves=g['moves'][:g['prefix']]
 for u in moves:b.push_usi(u)
 score=.5;reason='cap';seen=set();count={b.zobrist_hash():1}
 for k in range(300):
  if '--fresh' in sys.argv:seen.add(b.zobrist_hash())
  m=choose(b,b.turn^(i%2),seen)
  b.push(m);moves.append(cs.move_to_usi(m))
  if b.is_game_over():score=int(b.turn!=i%2);reason='mate';break
  h=b.zobrist_hash();count[h]=count.get(h,0)+1
  if count[h]>=4:
   reason='repeat';d=b.is_draw()
   if d in (cs.REPETITION_WIN,cs.REPETITION_LOSE):score=int((d==cs.REPETITION_WIN)==(b.turn==i%2))
   break
 print(json.dumps(dict(i=i,score=score,prefix=g['prefix'],moves=moves,reason=reason)),flush=True)
