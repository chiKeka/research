import bpy, math
from mathutils import Vector
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(n,col,metal=0,rough=.45):
 m=bpy.data.materials.new(n);m.diffuse_color=(*col,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
navy=mat('Deep navy ceramic',(0.016,.065,.11),.09,.26);blue=mat('Cobalt ceramic',(.035,.19,.39),.16,.28);white=mat('Ivory porcelain',(.89,.91,.90),.04,.30);copper=mat('Copper',(.68,.22,.08),.67,.29);plinth=mat('Slate white',(.63,.75,.78),.05,.5);floor=mat('Paper grey',(.94,.95,.94),0,.72);lines=mat('Engraved blue-grey',(.31,.45,.50),.1,.55);glass=mat('Pale blue',(.4,.61,.7),.12,.35)
def box(n,loc,dim,m,bevel=.08):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 if bevel:
  b=o.modifiers.new('Machined edges','BEVEL');b.width=bevel;b.segments=4;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 return o
def sphere(n,loc,r,m):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=16,radius=r,location=loc);o=bpy.context.object;o.name=n;o.data.materials.append(m);bpy.ops.object.shade_smooth();return o
def rod(n,a,b,r,m):
 a,b=Vector(a),Vector(b);d=b-a
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=d.length,location=(a+b)/2);o=bpy.context.object;o.name=n;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.data.materials.append(m);bpy.ops.object.shade_smooth();return o
# Architectural gallery: real two critical paths published for j3047_9, spatial layout illustrative.
nodes={1:(-4.8,0,1.05),3:(-3.6,1.45,2.0),6:(-2.3,1.45,2.0),2:(-3.8,-1.45,1.05),5:(-2.95,-1.45,1.05),8:(-2.1,-1.45,1.05),12:(-1.1,-1.45,1.05),17:(.05,0,1.5),18:(.95,0,1.5),20:(1.85,0,1.5),21:(2.75,0,1.5),27:(3.65,0,1.5),31:(4.55,0,1.5),32:(5.45,0,1.5)}
paths=[[1,3,6,17,18,20,21,27,31,32],[1,2,5,8,12,17,18,20,21,27,31,32]];edges=sorted({(u,v) for p in paths for u,v in zip(p,p[1:])})
box('Foundation',(0,0,-.4),(12.4,5.8,.5),navy,.14);box('Exhibition plate',(0,0,-.08),(12.15,5.55,.2),white,.06)
# Engraved grid integrated into base surface. Lines are decorative geometry, not quantitative axes.
for x in range(-5,6):box('Engraved grid',(x,0,.028),(.018,5.2,.008),plinth,.001)
for y in range(-2,3):box('Engraved grid',(0,y,.028),(11.8,.022,.008),plinth,.001)
# Distinct path tracks on the same board.
for u,v in edges:
 a=nodes[u];b=nodes[v];cut=(u,v) in [(6,17),(8,12)]
 rod(f'Edge {u}-{v}',a,b,.063 if cut else .047,copper if cut else blue)
 for end in (a,b):pass
for id,(x,y,z) in nodes.items():
 rod(f'Mount {id}',(x,y,.05),(x,y,z-.18),.047,lines)
 sphere('Joint '+str(id),(x,y,z),.19 if id in [1,17,32] else .15,navy if id in [1,17,32] else white)
 # circular mounting fixture
 rod('Ground marker',(x,y,.035),(x,y,.07),.105,navy)
# small copper omission insets on the platform, visually tie highlighted edges without adding pseudo data
for u,v in [(6,17),(8,12)]:
 a=nodes[u];b=nodes[v]
 rod('Copper reference',(a[0],a[1],.055),(b[0],b[1],.055),.027,copper)
# base plates with separate etched data/evidence pavilions deliberately absent; main visual is real graph.
box('floor',(0,0,-.78),(200,200,.2),floor,0)
def aim(o,target):o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(10,-15,11.7));cam=bpy.context.object;aim(cam,(.1,0,.42));cam.data.type='ORTHO';cam.data.ortho_scale=15.4;bpy.context.scene.camera=cam
def area(name,loc,power,size,target=(0,0,0)):
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.name=name;o.data.energy=power;o.data.shape='DISK';o.data.size=size;aim(o,target)
area('Large window',(-4,-5,12),2200,8);area('Fill',(5,1,8),1200,7);area('Rim',(-3,7,8),1600,5)
scene=bpy.context.scene;scene.world.color=(.35,.35,.35);scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False;scene.render.resolution_x=1500;scene.render.resolution_y=840;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False
scene.view_settings.view_transform='AgX';scene.render.filepath='gallery-model.png';bpy.ops.wm.save_as_mainfile(filepath='gallery-model.blend');bpy.ops.render.render(write_still=True)
