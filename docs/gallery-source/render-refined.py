import bpy
from mathutils import Vector
s=bpy.context.scene;c=s.camera
c.data.ortho_scale=17.7
s.render.resolution_x=1680;s.render.resolution_y=960;s.cycles.samples=80
s.render.filepath='gallery-refined.png';bpy.ops.render.render(write_still=True)
# Second view uses exactly the same model and materials.
c.location=(16,-6,14);c.rotation_euler=(Vector((0,0,.5))-c.location).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=14.4
s.render.resolution_x=1200;s.render.resolution_y=960;s.cycles.samples=48
s.render.filepath='gallery-detail.png';bpy.ops.render.render(write_still=True)
