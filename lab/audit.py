"""Paired results for the research build. pip install cshogi"""
import json,statistics,sys,math,cshogi as cs
games=sorted(map(json.loads,open(sys.argv[1])),key=lambda g:g['i'])
assert len({g['i'] for g in games})==len(games)
for i,g in enumerate(games):
 b=cs.Board()
 for u in g['moves']:
  m=b.move_from_usi(u)
  assert m and b.is_legal(m),(g['i'],u,b.sfen())
  b.push(m)
 if i%2:assert games[i-1]['moves'][:g['prefix']]==g['moves'][:g['prefix']]
 g['mate']=bool(b.is_game_over())
def report(gs):
 pairs=[(g['score']+h['score'])/2 for g,h in zip(gs[::2],gs[1::2])]
 x=statistics.mean(pairs)
 d=1.96*statistics.stdev(pairs)/len(pairs)**.5
 print(len(gs),'wins',sum(g['score']==1 for g in gs),'draws',sum(g['score']==.5 for g in gs),'mate',sum(g['mate'] for g in gs),'score',x,'CI',x-d,x+d,'delta',400*math.log10(x/(1-x)))
 print('unique_pairs',len(set(tuple(g['moves'][:g['prefix']]) for g in gs[::2])))
 print('plies',sum(len(g['moves']) for g in gs))
report(games[:100]);report(games)
