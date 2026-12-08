"""Certified finite empirical CDF via directed rounding and integer mass truncation."""
from collections import Counter
from itertools import product
from pathlib import Path
import json,time,random,hashlib
import numpy as np
from statsmodels.datasets import star98
SCALE=1<<50

def rounded_cdf(scores,draws,width,direction,scale=SCALE):
    k=len(scores)
    if not(k>0 and draws>0 and width>0 and direction in ('floor','ceil') and 0<scale<=((1<<63)-1)//k): raise ValueError('invalid input or overflow risk')
    cat=Counter(s//width if direction=='floor' else -((-s)//width) for s in scores)
    lo,hi=min(cat),max(cat);a=np.array([scale],dtype=np.int64);start=0;peak=1;ops=0
    for _ in range(draws):
        b=np.zeros(len(a)+hi-lo,dtype=np.int64)
        for v,w in cat.items():
            d=v-lo;b[d:d+len(a)]+=a*w;ops+=len(a)
        b//=k
        nz=np.flatnonzero(b)
        if not len(nz):return 0,scale,peak,ops
        start+=lo+int(nz[0]);a=b[nz[0]:nz[-1]+1];peak=max(peak,len(a))
    end=max(0,min(len(a),1-start));kept=int(a.sum());accepted=int(a[:end].sum())
    return accepted,accepted+scale-kept,peak,ops

def certificate(g,p,q,width,draws=None,scale=SCALE):
    if not(0<=p<=q and q>0 and all(0<=c<=n and n>0 for c,n in g)):raise ValueError('invalid groups or threshold')
    scores=[q*c-p*n for c,n in g];draws=len(g) if draws is None else draws
    a=rounded_cdf(scores,draws,width,'ceil',scale);b=rounded_cdf(scores,draws,width,'floor',scale)
    assert 0<=a[0]<=b[1]<=scale
    return dict(lower=a[0],upper=b[1],scale=scale,width=width,peak=max(a[2],b[2]),updates=a[3]+b[3])

def run():
    d=star98.load_pandas().data;g=[(int(c),int(c+b)) for c,b in zip(d.NABOVE,d.NBELOW)]
    rows=[];checks=0;rng=random.Random(20261208)
    for _ in range(100):
        gs=[(lambda n:(rng.randrange(n+1),n))(rng.randrange(1,10)) for i in range(rng.randrange(1,6))]
        draws=rng.randrange(1,6);p=rng.randrange(11);q=10
        exact=sum(sum(q*gs[i][0]-p*gs[i][1] for i in idx)<=0 for idx in product(range(len(gs)),repeat=draws));mass=len(gs)**draws
        for w in (1,3,11):
            r=certificate(gs,p,q,w,draws,scale=1<<24);assert r['lower']*mass<=exact*r['scale']<=r['upper']*mass;checks+=1
    for p in (300,330,350,370,390,410,430,450,470,490,510,540):
        prev=None
        for width in (20000,10000):
            t=time.perf_counter();r=certificate(g,p,1000,width);r['elapsed_seconds']=time.perf_counter()-t;r['threshold_numerator']=p;r['threshold_denominator']=1000
            if prev:r['lower']=max(r['lower'],prev['lower']);r['upper']=min(r['upper'],prev['upper'])
            assert r['lower']<=r['upper'];rows.append(r);prev=r
    for p in (356,358,360,451,453,455,457):
        t=time.perf_counter();r=certificate(g,p,1000,2500);r['elapsed_seconds']=time.perf_counter()-t;r['threshold_numerator']=p;r['threshold_denominator']=1000;rows.append(r)
    out={'dataset':'STAR98','groups':len(g),'total':sum(n for c,n in g),'correct':sum(c for c,n in g),'sha256_counts':hashlib.sha256(json.dumps(g,separators=(',',':')).encode()).hexdigest(),'exhaustive_checks':checks,'rows':rows}
    fine=rows;out['quantile_brackets']={}
    for a,b in [(1,40),(39,40)]:
        below=[r['threshold_numerator'] for r in fine if r['upper']*b<a*SCALE];above=[r['threshold_numerator'] for r in fine if r['lower']*b>=a*SCALE]
        out['quantile_brackets'][f'{a}/{b}']=[max(below,default=0)/1000,min(above,default=1000)/1000]
    return out
if __name__=='__main__':
    out=run();assert out['sha256_counts']=='9c1efcdd4738eaaec81530ab642e99ec454674b2381125a4dc3399fbf3c9dfb7';assert out['quantile_brackets']=={'1/40':[0.356,0.36],'39/40':[0.451,0.457]};Path(__file__).with_name('full_star98_results.json').write_text(json.dumps(out,indent=2)+'\n');print(out['quantile_brackets']);print('seconds',sum(x['elapsed_seconds'] for x in out['rows']))
