import os
Pieza.todas[:] = [q for q in Pieza.todas if q.j == 'suelo']
tabla, jt, tris = construir(False)
for o in bpy.data.objects:  # cada objeto queda con su origen en el suelo
    o.data.transform(Matrix.Translation(o.location)); o.location = (0, 0, 0)
opc = dict(export_format='GLB', export_yup=True, export_animations=False, export_materials='EXPORT', export_vertex_color='ACTIVE', export_normals=True, export_cameras=False, export_lights=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7, export_draco_position_quantization=13, export_draco_normal_quantization=9, export_draco_texcoord_quantization=10, export_draco_color_quantization=10)
bpy.ops.export_scene.gltf(filepath=RAIZ + '/public/modelo/calle.glb', **opc)
result = dict(piezas=[t['n'] for t in tabla], tris=tris, kb=os.path.getsize(RAIZ + '/public/modelo/calle.glb') // 1024)
