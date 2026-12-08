import hashlib,json,math,time
from collections import defaultdict, Counter
from fractions import Fraction
import statsmodels
from statsmodels.datasets import star98

def oracle(g):
    k=len(g); f=math.factorial(k); fact=[math.factorial(i) for i in range(k+1)]; hist=Counter()
    def go(i,left,c,n,d):
        if i==k-1:
            a,b=g[i]; hist[Fraction(c+left*a,n+left*b)]+=f//(d*fact[left]); return
        a,b=g[i]
        for v in range(left+1): go(i+1,left-v,c+v*a,n+v*b,d*fact[v])
    go(0,k,0,0,1); assert sum(hist.values())==k**k
    return hist

def cdf(g,p,q,absorb=True):
    k=len(g); cat=Counter(q*c-p*n for c,n in g); lo=min(cat); hi=max(cat); states={0:1}; yes=no=steps=0; peak=1
    for j in range(k+1):
        r=k-j; new=defaultdict(int)
        for s,m in states.items():
            if r==0 or (absorb and (s+r*hi<=0 or s+r*lo>0)):
                if s+r*hi<=0: yes+=m*k**r
                else: no+=m*k**r
            else:
                for w,v in cat.items(): new[s+w]+=m*v;steps+=1
        states=new;peak=max(peak,len(states))
        if not states: break
    assert yes+no==k**k
    return yes,steps,peak

def run():
    data=star98.load_pandas().data
    groups=[(int(c),int(c+b)) for c,b in zip(data.NABOVE,data.NBELOW)]
    assert len(groups)==303 and all(0<=c<=n and n>0 for c,n in groups)
    digest=hashlib.sha256(json.dumps(groups,separators=(',',':')).encode()).hexdigest(); rows=[]; counts=Counter(); times=[0.,0.]
    for i in range(0,len(groups),8):
        g=groups[i:i+8];h=oracle(g);mass=len(g)**len(g);s=0; quant=[]
        for x,w in sorted(h.items()):
            s+=w
            while len(quant)<2 and s*40>=mass*[1,39][len(quant)]:quant.append(x)
        thresholds=[Fraction(p,10) for p in range(4,9)]+quant
        for t in thresholds:
            want=sum(w for x,w in h.items() if x<=t);runs=[]
            for flag in [True,False] if counts['checks']%2==0 else [False,True]:
                t0=time.perf_counter();res=cdf(g,t.numerator,t.denominator,flag);times[0 if flag else 1]+=time.perf_counter()-t0;runs.append((flag,res))
            a,b=dict(runs)[True],dict(runs)[False];assert a[0]==b[0]==want
            counts.update(checks=1,optimized_transitions=a[1],baseline_transitions=b[1]);counts['nontrivial']+=0<want<mass
            counts['optimized_wins']+=a[1]<b[1]
        rows.append(dict(start=i+1,size=len(g),total=sum(n for c,n in g),correct=sum(c for c,n in g),support=len(h),interval=list(map(str,quant))))
    return dict(dataset='statsmodels STAR98',version=statsmodels.__version__,sha256_counts=digest,groups=len(groups),blocks=len(rows),counts=dict(counts),timing_seconds=dict(optimized=times[0],baseline=times[1]),rows=rows)
if __name__=='__main__':
    result=run()
    assert result['sha256_counts']=='9c1efcdd4738eaaec81530ab642e99ec454674b2381125a4dc3399fbf3c9dfb7'
    assert result['counts']=={'checks':266,'optimized_transitions':2154723,'baseline_transitions':11685554,'nontrivial':201,'optimized_wins':266}
    print(json.dumps(result,indent=2))
