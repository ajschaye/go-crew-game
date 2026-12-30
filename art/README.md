# Models and surfaces

Scripts make everything in `public/models` and `public/textures`. The game does not need them to run. Use them to change how
something looks.

| Script | Makes |
|---|---|
| `vehicles.py` | Fire truck, airplane, cars and van, built from scratch in Blender |
| `people.py` | The crew, neighbours and passengers |
| `textures.py` | Walls, road, paving, grass and leaves |
| `pack.sh` | Small files for the web, from the models that the first two write |

`vehicles.py` and `people.py` need Blender as a Python module (`pip install bpy`). `textures.py` needs `numpy` and `pillow`.
The start of each script says how to run it.

## Sources

Both are CC0, which means free to use for anything.

- **Bodies:** the base mesh and shapes from [MakeHuman](https://github.com/makehumancommunity/makehuman).
- **Movements:** the [Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) by Quaternius.

The fire truck carries the game's own "Go Crew" markings, not those of a real fire department.
