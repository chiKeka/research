import bpy
from mathutils import Vector
s=bpy.context.scene;c=s.camera;c.location=(16,-6,14);c.rotation_euler=(Vector((0,0,.5))-c.location).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=10.5;s.render.resolution_x=800;s.render.resolution_y=1100;s.cycles.samples=24;s.render.filepath='gallery-mobile.png';bpy.ops.render.render(write_still=True)
