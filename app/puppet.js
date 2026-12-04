// papercraft_film / puppet.js
// Dual-Layer Hot-Swappable Cardstock Puppet (Body Card @ z=0 + High-Res Head Card @ z=+headZ).
// Swapping `assets/slots/sister_head.png` or `brother_head.png` updates every chapter in 1 command with zero 3D re-layout!
import { imageCard } from 'papercraft/lib/paperkit-3d.js';

export const loadImage = async (url) => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

/**
 * Build a 2-layer pop-up puppet Group standing on y = 0 (ready for H.popup({ node, height })).
 * - bodyImg: neck-down cardstock cutout (flush flat bottom on y = 0)
 * - headImg: high-resolution 1024x1024 cardstock head cutout (mounted in front of the neck tab!)
 */
export function buildDualPuppet(THREE, paper, {
  bodyImg,
  headImg,
  bodyHeight = 4.2,
  headHeight = 2.05,
  neckX = 0.0,
  neckY = 3.65,
  chinAnchor = 0.12,
  headZ = 0.13,
  headTilt = 0.03,
  flipBody = false,
  flipHead = false,
} = {}) {
  const root = new THREE.Group();

  const bodyCard = imageCard(bodyImg, {
    height: bodyHeight,
    paper,
    thickness: 0.085,
    rim: 0,
    contact: 0.16,
    tooth: 0.36,
    back: 'kraft',
    flipX: flipBody,
    maxPx: 1200,
  });
  root.add(bodyCard);

  // Child pivot at the neck joint so the high-res head sits 1.5 card-thicknesses proud of the collar
  // (casting a real subtle paper relief shadow onto the collar!) and gently nods with the breeze.
  const headPivot = new THREE.Group();
  headPivot.position.set(neckX, neckY - headHeight * chinAnchor, headZ);

  const headCard = imageCard(headImg, {
    height: headHeight,
    paper,
    thickness: 0.085,
    rim: 0,
    contact: 0.04,
    tooth: 0.34,
    back: 'kraft',
    flipX: flipHead,
    maxPx: 1400,
  });
  headPivot.add(headCard);
  headPivot.rotation.z = headTilt;
  root.add(headPivot);

  root.userData.headPivot = headPivot;
  root.userData.baseTilt = headTilt;
  root.userData.totalHeight = neckY + headHeight * 0.82;
  return root;
}
