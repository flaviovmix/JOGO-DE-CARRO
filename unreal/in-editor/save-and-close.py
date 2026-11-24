"""Roda DENTRO do editor (python -I editor.py close): salva tudo que mudou e fecha o editor."""
import unreal

unreal.EditorLoadingAndSavingUtils.save_dirty_packages(True, True)
unreal.SystemLibrary.quit_editor()
