# Kale modellerini üretir: python kale.py <cikis_klasoru>   (bpy gerekir)
import bpy, bmesh, math, random, sys
from mathutils import Vector, Matrix, noise
OUT = sys.argv[-1]
random.seed(7)

def temizle():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def tas(bm, renkler, boyut, M, kaba=0.05):
    """pahli, gurultu ile bozulmus (displacement) tek bir tas blogu; arka yuzu silinir (-Y on yuz)"""
    t = bmesh.new()
    bmesh.ops.create_cube(t, size=1)
    bmesh.ops.scale(t, vec=boyut, verts=t.verts)
    bmesh.ops.bevel(t, geom=t.edges[:], offset=0.07, segments=1, affect='EDGES', profile=0.5)
    t.normal_update()
    bmesh.ops.delete(t, geom=[f for f in t.faces if f.normal.y > 0.9], context='FACES')
    kay = Vector((random.random()*50, random.random()*50, random.random()*50))
    for v in t.verts:
        v.co += noise.noise_vector(v.co*2.3 + kay) * kaba
    ton = random.uniform(0.72, 1.0); sicak = random.uniform(-0.04, 0.05)
    harita = {}
    for v in t.verts: harita[v] = bm.verts.new(M @ v.co)
    for f in t.faces:
        yeni = bm.faces.new([harita[v] for v in f.verts])
        renkler.append((yeni, (ton+sicak, ton, ton-sicak)))
    t.free()

def duvar_yuzu(bm, renkler, W, H, M):
    sira = 8; h = H/sira
    for r in range(sira):
        x = -W/2
        while x < W/2 - 0.01:
            w = random.uniform(0.9, 1.6)
            if r % 2 and x == -W/2: w *= 0.55
            if W/2 - (x+w) < 0.5: w = W/2 - x
            d = random.uniform(0.22, 0.34)
            tas(bm, renkler, (w-0.05, d, h-0.05), M @ Matrix.Translation((x+w/2, -d/2+0.1, r*h+h/2)))
            x += w

def bitir(ad, bm, renkler):
    """mesh olustur, Cycles ile vertex ambient occlusion pisir, glb olarak kaydet"""
    bm.normal_update()
    bm.faces.index_update()
    me = bpy.data.meshes.new(ad)
    tonlar = {f.index: c for f, c in renkler}
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(ad, me); bpy.context.collection.objects.link(ob)
    ao = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = ao
    mat = bpy.data.materials.new('m'); mat.use_nodes = True; me.materials.append(mat)
    zemin = bpy.data.meshes.new('z'); zemin.from_pydata([(-20,-20,-0.02),(20,-20,-0.02),(20,20,-0.02),(-20,20,-0.02)], [], [(0,1,2,3)])
    zo = bpy.data.objects.new('z', zemin); bpy.context.collection.objects.link(zo)
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48
    w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 0.8
    bpy.context.view_layer.objects.active = ob; ob.select_set(True); zo.select_set(False)
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    ao = me.color_attributes['Col']
    for p in me.polygons:
        ton = tonlar.get(p.index, (0.45, 0.43, 0.4))
        for li in p.loop_indices:
            a = 0.25 + 0.75*ao.data[li].color[0]
            ao.data[li].color = (ton[0]*a, ton[1]*a, ton[2]*a, 1)
    bpy.data.objects.remove(zo)
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{ad}.glb', export_format='GLB', use_selection=True,
        export_vertex_color='ACTIVE', export_normals=True, export_texcoords=False, export_materials='EXPORT')
    print(ad, 'ucgen', sum(len(p.vertices)-2 for p in me.polygons))

def kutu(bm, boyut, merkez):
    t = bmesh.ops.create_cube(bm, size=1)['verts']
    bmesh.ops.scale(bm, vec=boyut, verts=t); bmesh.ops.translate(bm, vec=merkez, verts=t)

W, H = 4.0, 5.0
for ad, yuzler in (('duvar_tek', [0]), ('duvar_cift', [0, 1])):
    temizle(); bm = bmesh.new(); renk = []
    kutu(bm, (W, 1.6, H), (0, 0, H/2))                       # harc / cekirdek
    for y in yuzler:
        duvar_yuzu(bm, renk, W, H, Matrix.Rotation(math.pi*y, 4, 'Z') @ Matrix.Translation((0, -0.9, 0)))
    for x in (-1.0, 1.0):                                     # mazgallar
        for y, don in ((-0.7, 0), (0.7, math.pi)):
            tas(bm, renk, (1.15, 0.6, 0.95), Matrix.Translation((x, y, H+0.47)) @ Matrix.Rotation(don, 4, 'Z'))
    bitir(ad, bm, renk)

temizle(); bm = bmesh.new(); renk = []                        # kule
R, KH = 3.0, 10.0
g = bmesh.ops.create_cone(bm, cap_ends=True, segments=20, radius1=R-0.05, radius2=R-0.05, depth=KH)['verts']
bmesh.ops.translate(bm, vec=(0, 0, KH/2), verts=g)
for r in range(14):
    n = 16
    for i in range(n):
        a = (i + 0.5*(r % 2))*2*math.pi/n
        M = Matrix.Rotation(a, 4, 'Z') @ Matrix.Translation((0, -R-0.02, r*KH/14 + KH/28))
        tas(bm, renk, (2*math.pi*R/n-0.04, random.uniform(0.2, 0.32), KH/14-0.05), M)
for i in range(10):
    tas(bm, renk, (1.1, 0.7, 1.0), Matrix.Rotation(i*2*math.pi/10, 4, 'Z') @ Matrix.Translation((0, -R-0.1, KH+0.45)))
bitir('kule', bm, renk)

def silindir(bm, renk, r1, r2, h, M, ton, seg=14):
    once = set(bm.faces)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h, matrix=M)
    renk.extend((f, ton) for f in bm.faces if f not in once)

temizle(); bm = bmesh.new(); renk = []                        # fici
odun, demir = (0.42, 0.24, 0.11), (0.12, 0.12, 0.13)
for z0, r0, r1 in ((0.2, 0.58, 0.72), (0.6, 0.72, 0.75), (1.0, 0.75, 0.72), (1.4, 0.72, 0.58)):
    silindir(bm, renk, r0, r1, 0.4, Matrix.Translation((0, 0, z0)), odun)
for z in (0.18, 0.55, 1.05, 1.42):
    r = 0.64 if z in (0.18, 1.42) else 0.765
    silindir(bm, renk, r, r, 0.09, Matrix.Translation((0, 0, z)), demir)
bitir('fici', bm, renk)

temizle(); bm = bmesh.new(); renk = []                        # top (+X yonune bakar)
yan = Matrix.Rotation(math.pi/2, 4, 'Y')
silindir(bm, renk, 0.48, 0.3, 2.8, Matrix.Translation((0.3, 0, 1.25)) @ yan, demir)
for x, r in ((-1.0, 0.52), (0.0, 0.46), (1.65, 0.38)):
    silindir(bm, renk, r, r, 0.16, Matrix.Translation((x, 0, 1.25)) @ yan, demir)
for y in (-0.65, 0.65):
    silindir(bm, renk, 0.65, 0.65, 0.18, Matrix.Translation((-0.2, y, 0.65)) @ Matrix.Rotation(math.pi/2, 4, 'X'), odun)
    once = set(bm.faces); kutu(bm, (2.0, 0.16, 0.45), (-0.4, y*0.7, 0.85)); renk.extend((f, odun) for f in bm.faces if f not in once)
bitir('top', bm, renk)
