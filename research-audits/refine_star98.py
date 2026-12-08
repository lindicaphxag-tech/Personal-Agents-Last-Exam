"""Refine both full-data conditional bootstrap quantile brackets with directed rounding."""
import json,time
from full_star98_certificate import certificate,star98,SCALE
from pathlib import Path

def refine():
    root=Path(__file__).resolve().parent
    x=json.loads((root/'full_star98_results.json').read_text());d=star98.load_pandas().data;g=[(int(c),int(c+b)) for c,b in zip(d.NABOVE,d.NBELOW)]
    rows=[]
    for p in (357,358,359,453,454,455,456):
        t=time.perf_counter();r=certificate(g,p,1000,1250);r.update(threshold_numerator=p,threshold_denominator=1000,elapsed_seconds=time.perf_counter()-t);rows.append(r)
        print(p,r['lower']/SCALE,r['upper']/SCALE,r['elapsed_seconds'],flush=True)
    x['rows']+=rows;x['refinement_rows']=len(rows)
    for a,b in [(1,40),(39,40)]:
        below=[r['threshold_numerator'] for r in x['rows'] if r['upper']*b<a*SCALE];above=[r['threshold_numerator'] for r in x['rows'] if r['lower']*b>=a*SCALE];x['quantile_brackets'][f'{a}/{b}']=[max(below,default=0)/1000,min(above,default=1000)/1000]
    (root/'full_star98_refined_results.json').write_text(json.dumps(x,indent=2)+'\n');print(x['quantile_brackets'])
if __name__=='__main__':refine()
