# Masked Drifter · Wide brim · Needs extra wall clearance

Allow 0.12 m extra lateral clearance per side to avoid the hat clipping through walls. Load character.glb with the original controller. Each of body, head, hand_R, hand_L, foot_R and foot_L is a direct child of character. The loose fists are slightly inset around their original pivots to keep the silhouette within the 0.50 m radius. All six pivots match character-template.glb. The waist is the origin, Y is up, +Z is forward and the soles are at −0.78 m. The brim reaches a radius of 0.62 m and the crown reaches Y = 0.93 m in the rest pose.

The model contains 3,016 triangles and one opaque material with vertex colours. The hat, bandana and cigarette move with the head. The game controls the six parts and supplies the cloth, rope, twig geometry and any smoke.

Apply poncho.png to the game's glider cloth as an sRGB colour map. Use white material colour and disable the original cloth vertex tint. Wrap horizontally and clamp vertically. The top is the neck, the bottom is the hem and the centre faces forward. The preview uses the template's reference cloth with this texture. The game's cloth geometry determines the actual drape and hand coverage.

## Sources

Original model and textile created for this project from the selected Masked Drifter design. The user supplied character-template.glb, SKIN-BRIEF.md and visual references. The template provided the pivot coordinates and the reference cloth used in the preview only. No third-party meshes or textures are included. The preview labels use DejaVu Sans Bold rendered into the image. Font source and licence https://dejavu-fonts.github.io/License.html
