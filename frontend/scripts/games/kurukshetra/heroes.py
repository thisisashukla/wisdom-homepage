from dress import *
import os
for kind,mu in(('arjuna',1.0),('krishna',.45)):
    reset();rig,O,B=hero(kind,mu,hairlen=1.18 if kind=='arjuna' else 1.2,hairn=480 if kind=='arjuna' else 300)
    if kind=='krishna':
        for o in O:
            if o.name in('body',):decim(o,.45)
            if o.name in('dhoti','cap','crown'):decim(o,.5)
    ao(O);print(kind,sum(len(p.vertices)-2 for o in O for p in o.data.polygons))
    import logging;logging.disable(50);export(f'../game/{kind}.glb');print(os.path.getsize(f'../game/{kind}.glb'))
    # shade
    preview(f'/tmp/{kind}.png',(-1.0,2.0,1.75),(0,0,1.42),800,800,60)
