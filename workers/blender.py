"""Offline Cycles reconstruction plates. Input is data, never Python from a project."""
import bpy
import json, math, os, sys, random
from mathutils import Vector
from math import sin,cos,pi

path=sys.argv[sys.argv.index('--')+1]
with open(path,encoding='utf-8') as src:
    job=json.load(src)
bpy.ops.wm.read_factory_settings(use_empty=True)
world=bpy.context.scene
world.world=bpy.data.worlds.new('Space')
world.world.color=(.002,.004,.011)
world.render.engine='CYCLES'
world.cycles.samples=24
world.cycles.use_denoising=False
world.cycles.seed=47
world.render.resolution_x=job['width']
world.render.resolution_y=job['height']
world.render.resolution_percentage=100
world.render.image_settings.file_format='PNG'
world.render.image_settings.color_mode='RGB'
world.render.fps=job['fps']
world.render.use_persistent_data=True
world.view_settings.view_transform='AgX'
rnd=random.Random(47)

def material(name,rgb,metal=0,rough=.54,bumpy=0):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=(*rgb,1)
    shader.inputs['Metallic'].default_value=metal
    shader.inputs['Roughness'].default_value=rough
    if bumpy:
        tex=nodes.new('ShaderNodeTexNoise')
        tex.inputs['Scale'].default_value=bumpy
        tex.inputs['Detail'].default_value=6
        bump=nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.48
        bump.inputs['Distance'].default_value=.085
        link(tex.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs['Normal'],shader.inputs['Normal'])
        ramp=nodes.new('ShaderNodeValToRGB')
        stops=ramp.color_ramp.elements
        stops[0].position=.32
        stops[0].color=(*(c*.26 for c in rgb),1)
        stops[1].position=.68
        stops[1].color=(*rgb,1)
        if name=='Earth':
            stops.new(.49).color=(.015,.12,.36,1)
            stops.new(.54).color=(.08,.18,.12,1)
            stops[1].color=(.83,.88,.96,1)
        link(tex.outputs['Fac'],ramp.inputs['Fac'])
        link(ramp.outputs['Color'],shader.inputs['Base Color'])
    return mat
rock=material('Regolith',(.46,.45,.44),bumpy=14)
ocean=material('Earth',(.04,.16,.49),bumpy=4.5)
foil=material('Thermal foil',(.92,.46,.094),.79,.32)
steel=material('Aluminium',(.59,.64,.71),.8,.28)
white=material('Ceramic',(.84,.86,.91))
black=material('Insulation',(.017,.024,.038),.25)
glass=material('Visor',(.49,.22,.04),.9,.105)
def obj(mat,pos,scale,parent=None):
    ob=bpy.context.object
    ob.data.materials.append(mat)
    ob.parent=parent
    ob.location=pos
    ob.scale=scale
    return ob
def sphere(mat,pos,r,parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32)
    ob=obj(mat,pos,(r,r,r) if isinstance(r,(int,float)) else r,parent)
    for poly in ob.data.polygons: poly.use_smooth=True
    return ob
def drum(mat,pos,r,h,parent=None,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=48,radius1=r,radius2=r if r2 is None else r2,depth=h)
    return obj(mat,pos,(1,1,1),parent)
def box(mat,pos,scale,parent=None):
    bpy.ops.mesh.primitive_cube_add()
    return obj(mat,pos,scale,parent)
def group(parent=None):
    ob=bpy.data.objects.new('Rig',None)
    world.collection.objects.link(ob)
    ob.parent=parent
    return ob
def point(ob,target):
    ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add()
cam=world.camera=bpy.context.object
cam.data.sensor_fit='VERTICAL'
cam.data.angle=math.radians(job['lens'])
cam.data.lens=cam.data.sensor_height/(2*math.tan(math.radians(job['lens'])/2))
for pos,energy,rgb in [((-5,-4,6),1350,(1,.92,.82)),((4,2,5),1100,(.50,.73,1)),((2,-5,2),230,(.68,.77,1))]:
    bpy.ops.object.light_add(type='AREA',location=pos)
    lamp=bpy.context.object
    point(lamp,(0,0,0))
    lamp.data.energy=energy*job['light']
    lamp.data.color=rgb
    lamp.data.size=3
# A single mesh of emissive stars keeps the background inexpensive.
stars=material('Stars',(.5,.6,.8))
bs=stars.node_tree.nodes.get('Principled BSDF')
bs.inputs['Emission Color'].default_value=(.7,.84,1,1)
bs.inputs['Emission Strength'].default_value=3
verts=[]
for i in range(850):
    x,z=rnd.uniform(-27,27),rnd.uniform(-21,16)
    r=rnd.uniform(.006,.028)
    verts.extend([(x-r,24,z-r),(x+r,24,z-r),(x,24,z+r)])
mesh=bpy.data.meshes.new('Starfield')
mesh.from_pydata(verts,[],[(i,i+1,i+2) for i in range(0,len(verts),3)])
mesh.materials.append(stars)
world.collection.objects.link(bpy.data.objects.new('Starfield',mesh))
surface=job['mode']=='surface'
rig=group()
if surface:
    box(rock,(0,0,-.81),(20,16,.11))
    for i in range(145):
        x,y=rnd.uniform(-9,9),rnd.uniform(-4,12)
        r=rnd.uniform(.02,.18)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1)
        obj(rock,(x,y,-.7),(r,r*.8,r*.5))
    sphere(ocean,(-4,12,3),1.2)
    rig.location=(0,0,-.7)
    box(white,(0,.24,1),(.31,.18,.45),rig)
    sphere(white,(0,0,1),(.38,.29,.52),rig)
    sphere(white,(0,0,1.67),.34,rig)
    sphere(glass,(0,-.20,1.69),(.30,.19,.25),rig)
    limbs=[]
    for side in (-1,1):
        for arm in (True,False):
            limb=group(rig)
            limb.location=(side*(.43 if arm else .19),0,1.31 if arm else .68)
            sphere(white,(0,0,-.29),(.14,.14,.38),limb)
            drum(black,(0,0,-.47),.137,.045,limb)
            sphere(white,(0,-.05,-.56),(.135,.18,.125),limb)
            limbs.append((limb,side*(1 if arm else -1)))
else:
    moon=sphere(rock,(-1.7,0,0),1.35)
    earth=sphere(ocean,(2.1,2.2,.65),.94)
    drum(steel,(0,0,0),.42,.55,rig,.28)
    drum(white,(0,0,.45),.28,.36,rig,.02)
    drum(black,(0,0,-.38),.23,.25,rig,.13)
    for z in [-.25,-.19,.18,.26]:drum(foil,(0,0,z),.36-.255*z,.018,rig)
    for i in range(12):
        a=i*pi/6
        drum(steel,(.36*cos(a),.36*sin(a),0),.012,.51,rig)
    if job.get('flame'):
        glow=material('Exhaust',(.42,.11,.01))
        nozzle=glow.node_tree.nodes.get('Principled BSDF')
        nozzle.inputs['Emission Color'].default_value=(1,.24,.025,1)
        nozzle.inputs['Emission Strength'].default_value=4
        flame=drum(glow,(0,0,-.76),.006,.54,rig,.12)
    lander=group(rig)
    box(white,(0,0,.16),(.23,.21,.21),lander)
    drum(foil,(0,0,-.13),.43,.26,lander)
    for i in range(4):
        a=i*pi/2+pi/4
        leg=drum(steel,(.43*cos(a),.43*sin(a),-.27),.024,.55,lander)
        leg.rotation_euler=(0,-.63,a)
        drum(foil,(.61*cos(a),.61*sin(a),-.49),.09,.035,lander)
for frame in range(job['first'],job['last']+1):
    t=frame/job['fps']+job['offset']
    if surface:
        cam.location=(3.8+sin(t*.25)*.6,-6.4,2.2)
        point(cam,(0,0,.6))
        for ob,side in limbs:ob.rotation_euler.x=side*sin(t*4)*.25
    else:
        cam.location=(0,-7.5,1)
        point(cam,(0,0,0))
        moon.rotation_euler.z=t*.07
        earth.rotation_euler.z=t*.15
        rig.location=(.1+sin(t*.6)*.6,-1,-.65+cos(t*.4)*.28)
        rig.rotation_euler=(.15,-.25,.6+t*.13)
        if job.get('flame'):
            flame.scale.z=1+.09*sin(t*36)
            flame.location.z=-.49-.27*flame.scale.z
        lander.location=(1.05+min(t*.06,.38),.15,-.32)
    world.render.filepath=os.path.join(os.path.dirname(path),str(frame)+'.png')
    bpy.ops.render.render(write_still=True)
    print('PLATE',frame,flush=True)
