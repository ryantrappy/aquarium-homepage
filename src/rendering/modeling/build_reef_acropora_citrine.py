"""Standalone Blender build for reef-acropora-citrine."""
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from terrace_colony import build

build('reef-acropora-citrine', 'brush')
