import cshogi as cs,json,collections,sys
b=cs.Board()
def attack(n):
 if not n:return None
 m=b.mate_move_in_1ply() if n==1 else b.mate_move(n)
 if not m:return None
 b.push(m)
 line=None
 if b.is_check():
  line=[]
  for r in list(b.legal_moves):
   b.push(r)
   sub=attack(n-2) if n>=3 else None
   b.pop()
   if sub is None:line=None;break
   if len(sub)+1>len(line):line=[cs.move_to_usi(r)]+sub
 b.pop()
 return [cs.move_to_usi(m)]+line if line!=None else None
out=collections.defaultdict(list)
for x in list(open(sys.argv[1])):
 row=json.loads(x);b.reset()
 for u in row['moves']:b.push_usi(u)
 for i in range(15):
  b.pop()
  if b.is_check() or b.turn!=0:continue
  for n in range(1,10,2):
   if not (b.mate_move_in_1ply() if n==1 else b.mate_move(n)):continue
   if len(out[n])<6:
    a=attack(n)
    if a and len(a)==n and all(t['s']!=b.sfen() for t in out[n]):
     out[n].append({'s':b.sfen(),'line':a})
   break
 if sum(map(len,out.values()))>=30:break
print({k:len(v) for k,v in out.items()})
open(sys.argv[2],'w').write('export default '+json.dumps([j for k in sorted(out) for j in out[k]]))
