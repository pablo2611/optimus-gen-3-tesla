tabla, jt, tris = construir()
bpy.ops.wm.save_as_mainfile(filepath=RAIZ + '/blender/optimus.blend', compress=True)
bpy.ops.export_scene.gltf(filepath=RAIZ + '/public/modelo/optimus.glb', export_format='GLB', export_yup=True, export_apply=False, export_animations=False,
    export_materials='EXPORT', export_vertex_color='ACTIVE', export_normals=True, export_tangents=False, export_cameras=False, export_lights=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=11, export_draco_color_quantization=10)
with open(RAIZ + '/public/modelo/rig.json', 'w', encoding='utf8') as f: json.dump(dict(piezas=tabla, juntas=jt, triangulos=tris), f, separators=(',', ':'))
import os
result = dict(piezas=len(tabla), juntas=len(jt), tris=tris, glb_kb=os.path.getsize(RAIZ + '/public/modelo/optimus.glb') // 1024)
