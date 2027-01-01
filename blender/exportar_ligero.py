"""Versión ligera del robot, para sombras y reflejos. Sale del mismo optimus.blend."""
import bpy, os
bpy.ops.wm.open_mainfile(filepath=RAIZ + '/blender/optimus.blend')
tris = 0
for o in [o for o in bpy.data.objects if o.type == 'MESH']:
    m = o.modifiers.new('ligero', 'DECIMATE'); n = sum(len(p.vertices) - 2 for p in o.data.polygons); m.ratio = min(1, max(.13, 260 / n))
    tris += n * m.ratio
bpy.ops.export_scene.gltf(filepath=RAIZ + '/public/modelo/optimus-ligero.glb', export_format='GLB', export_yup=True, export_apply=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_normals=True, export_cameras=False, export_lights=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=12, export_draco_normal_quantization=8, export_draco_texcoord_quantization=9, export_draco_color_quantization=8)
result = dict(tris=round(tris), kb=os.path.getsize(RAIZ + '/public/modelo/optimus-ligero.glb') // 1024)
