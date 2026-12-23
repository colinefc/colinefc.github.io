"""Ouvre un monstre dans Blender et ajoute un bouton « Exporter vers le jeu ».
   Lancement : voir blender/LISEZMOI.md"""
import sys
from pathlib import Path
import bpy

DOSSIER = Path(__file__).resolve().parent
NOM = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'araignee'   # ce qui suit « -- » dans la commande
MODELE = DOSSIER.parent / 'modeles' / f'{NOM}.glb'
FICHIER = DOSSIER / f'{NOM}.blend'


class JEU_OT_exporter(bpy.types.Operator):
    bl_idname = 'jeu.exporter'
    bl_label = 'Exporter vers le jeu'
    bl_description = f'Remplace modeles/{NOM}.glb par cette version'

    def execute(self, context):
        if context.object and context.object.mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')
        # Applique les agrandissements faits en mode Objet : le jeu fixe lui-même la taille des pièces
        bpy.ops.object.select_all(action='SELECT')
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
        bpy.ops.export_scene.gltf(filepath=str(MODELE), export_format='GLB', export_apply=True, export_animations=False)
        bpy.ops.wm.save_as_mainfile(filepath=str(FICHIER))
        self.report({'INFO'}, f'{NOM}.glb exporté. Recharge le jeu.')
        return {'FINISHED'}


class JEU_PT_panneau(bpy.types.Panel):
    bl_label = 'Séance de minuit'
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'Jeu'

    def draw(self, context):
        self.layout.operator('jeu.exporter', icon='EXPORT')


for c in (JEU_OT_exporter, JEU_PT_panneau):
    bpy.utils.register_class(c)

if FICHIER.exists():
    bpy.ops.wm.open_mainfile(filepath=str(FICHIER), load_ui=False)
else:
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    bpy.ops.import_scene.gltf(filepath=str(MODELE))
    bpy.ops.wm.save_as_mainfile(filepath=str(FICHIER))

for ecran in bpy.data.screens:                                 # affiche les textures dans la vue 3D
    for zone in ecran.areas:
        if zone.type == 'VIEW_3D':
            zone.spaces.active.shading.type = 'MATERIAL'
            zone.spaces.active.show_region_ui = True
