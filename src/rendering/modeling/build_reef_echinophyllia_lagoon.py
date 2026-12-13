"""Standalone Blender build for reef-echinophyllia-lagoon."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from terrace_colony import build

build('reef-echinophyllia-lagoon', 'chalice')
