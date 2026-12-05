# Dependency observability exhibit source

The model represents the two original critical paths in PSPLIB j3047_9 reported by the public Experiment 001. The activity joints and copper omitted relationships are topology-derived. Height, grid and camera geometry are illustrative, not durations or coordinates. No external artwork is incorporated.

In Blender, from this directory, generate the geometry and first render:
`blender -b -P render-gallery.py`
Then render the two landscape views and dedicated portrait separately from the saved scene:
`blender -b gallery-model.blend -P render-refined.py`
`blender -b gallery-model.blend -P render-mobile.py`
Convert the three PNG renders to WebP at quality 86 with ImageMagick. The frontend switches static rendered viewpoints; the actual existing interactive research tools remain on their own routes.
