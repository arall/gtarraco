"""Downloads the panoramas that see the walls of the area."""
import icgc
import views

world = views.World()
wanted = {i for wall in world.walls() for _, i in world.look(wall, 6)}
icgc.download([world.info[i] for i in sorted(wanted)])
print('done', len(wanted))
