import * as THREE from 'three';
import { type VrmSpecVersion } from './assetLoader';

/** Maps VRoid / VRM 0.x J_Bip_* and 3ds Max Bip001_* bone names to canonical Mixamo bone keys */
export const VROID_TO_MIXAMO: Record<string, string> = {
  j_bip_c_hips: 'hips',
  j_bip_c_spine: 'spine',
  j_bip_c_chest: 'spine1',
  j_bip_c_upperchest: 'spine2',
  j_bip_c_neck: 'neck',
  j_bip_c_head: 'head',
  j_bip_l_shoulder: 'leftshoulder',
  j_bip_l_upperarm: 'leftarm',
  j_bip_l_lowerarm: 'leftforearm',
  j_bip_l_hand: 'lefthand',
  j_bip_r_shoulder: 'rightshoulder',
  j_bip_r_upperarm: 'rightarm',
  j_bip_r_lowerarm: 'rightforearm',
  j_bip_r_hand: 'righthand',
  j_bip_l_upperleg: 'leftupleg',
  j_bip_l_lowerleg: 'leftleg',
  j_bip_l_foot: 'leftfoot',
  j_bip_l_toes: 'lefttoebase',
  j_bip_r_upperleg: 'rightupleg',
  j_bip_r_lowerleg: 'rightleg',
  j_bip_r_foot: 'rightfoot',
  j_bip_r_toes: 'righttoebase',
  j_bip_l_thumb1: 'lefthandthumb1',
  j_bip_l_thumb2: 'lefthandthumb2',
  j_bip_l_thumb3: 'lefthandthumb3',
  j_bip_l_index1: 'lefthandindex1',
  j_bip_l_index2: 'lefthandindex2',
  j_bip_l_index3: 'lefthandindex3',
  j_bip_r_thumb1: 'righthandthumb1',
  j_bip_r_thumb2: 'righthandthumb2',
  j_bip_r_thumb3: 'righthandthumb3',
  j_bip_r_index1: 'righthandindex1',
  j_bip_r_index2: 'righthandindex2',
  j_bip_r_index3: 'righthandindex3',
};

/** Compact (no spaces/underscores) aliases for 3ds Max Biped (Bip001) & standard VRM humanoid names */
export const COMPACT_BONE_TO_MIXAMO: Record<string, string> = {
  bip001pelvis: 'hips',
  bip001spine: 'spine',
  bip001spine1: 'spine1',
  bip001spine2: 'spine2',
  bip001neck: 'neck',
  bip001head: 'head',
  bip001lclavicle: 'leftshoulder',
  bip001lupperarm: 'leftarm',
  bip001lforearm: 'leftforearm',
  bip001lhand: 'lefthand',
  bip001rclavicle: 'rightshoulder',
  bip001rupperarm: 'rightarm',
  bip001rforearm: 'rightforearm',
  bip001rhand: 'righthand',
  bip001lthigh: 'leftupleg',
  bip001lcalf: 'leftleg',
  bip001lfoot: 'leftfoot',
  bip001ltoe0: 'lefttoebase',
  bip001rthigh: 'rightupleg',
  bip001rcalf: 'rightleg',
  bip001rfoot: 'rightfoot',
  bip001rtoe0: 'righttoebase',
  bip001lfinger0: 'lefthandthumb1',
  bip001lfinger01: 'lefthandthumb2',
  bip001lfinger02: 'lefthandthumb3',
  bip001lfinger1: 'lefthandindex1',
  bip001lfinger11: 'lefthandindex2',
  bip001lfinger12: 'lefthandindex3',
  bip001rfinger0: 'righthandthumb1',
  bip001rfinger01: 'righthandthumb2',
  bip001rfinger02: 'righthandthumb3',
  bip001rfinger1: 'righthandindex1',
  bip001rfinger11: 'righthandindex2',
  bip001rfinger12: 'righthandindex3',
};

/** Official VRM 0.x & VRM 1.0 humanoid bone names -> canonical Mixamo bone keys */
export const VRM_HUMAN_TO_MIXAMO: Record<string, string> = {
  hips: 'hips',
  spine: 'spine',
  chest: 'spine1',
  upperChest: 'spine2',
  neck: 'neck',
  head: 'head',
  leftShoulder: 'leftshoulder',
  leftUpperArm: 'leftarm',
  leftLowerArm: 'leftforearm',
  leftHand: 'lefthand',
  rightShoulder: 'rightshoulder',
  rightUpperArm: 'rightarm',
  rightLowerArm: 'rightforearm',
  rightHand: 'righthand',
  leftUpperLeg: 'leftupleg',
  leftLowerLeg: 'leftleg',
  leftFoot: 'leftfoot',
  leftToes: 'lefttoebase',
  rightUpperLeg: 'rightupleg',
  rightLowerLeg: 'rightleg',
  rightFoot: 'rightfoot',
  rightToes: 'righttoebase',
  leftThumbProximal: 'lefthandthumb1',
  leftThumbIntermediate: 'lefthandthumb2',
  leftThumbDistal: 'lefthandthumb3',
  leftIndexProximal: 'lefthandindex1',
  leftIndexIntermediate: 'lefthandindex2',
  leftIndexDistal: 'lefthandindex3',
  rightThumbProximal: 'righthandthumb1',
  rightThumbIntermediate: 'righthandthumb2',
  rightThumbDistal: 'righthandthumb3',
  rightIndexProximal: 'righthandindex1',
  rightIndexIntermediate: 'righthandindex2',
  rightIndexDistal: 'righthandindex3',
};

export interface MixamoRestPoseData {
  boneRestWorld: Map<string, THREE.Quaternion>;
  parentRestWorld: Map<string, THREE.Quaternion>;
}

export function normalizeBoneName(name: string): string {
  const clean = name.replace(/^mixamorig\d*:?/i, '').toLowerCase();
  if (VROID_TO_MIXAMO[clean]) return VROID_TO_MIXAMO[clean];
  const compact = clean.replace(/[\s_-]+/g, '');
  if (COMPACT_BONE_TO_MIXAMO[compact]) return COMPACT_BONE_TO_MIXAMO[compact];
  return clean;
}

/**
 * Extracts world rest-pose quaternions for every bone and its parent from a loaded Mixamo FBX skeleton.
 * Required to convert Mixamo bone-space keyframes (where legs are rotated 180° Z and arms ±90°)
 * onto VRM 0.x identity-rest skeletons without flipping legs upside-down!
 */
export function extractMixamoRestPose(fbxRoot: THREE.Object3D): MixamoRestPoseData {
  fbxRoot.updateMatrixWorld(true);
  const boneRestWorld = new Map<string, THREE.Quaternion>();
  const parentRestWorld = new Map<string, THREE.Quaternion>();

  fbxRoot.traverse((obj) => {
    if (!obj.name) return;
    const norm = normalizeBoneName(obj.name);
    if (boneRestWorld.has(norm)) return;

    const restQ = new THREE.Quaternion();
    obj.getWorldQuaternion(restQ);
    boneRestWorld.set(norm, restQ);

    const parentQ = new THREE.Quaternion();
    if (obj.parent) {
      obj.parent.getWorldQuaternion(parentQ);
    }
    parentRestWorld.set(norm, parentQ);
  });

  return { boneRestWorld, parentRestWorld };
}

export interface RetargetOptions {
  /** World-space bind-pose deviation A_bone from canonical T-pose (+X L-arm, -X R-arm, -Y legs). */
  bindPoseOffsets?: Map<string, THREE.Quaternion>;
  /** 0..1 animation delta blend for arm bones (fallback when leftArmDeltaBlend / rightArmDeltaBlend are omitted). */
  armDeltaBlend?: number;
  /** Optional independent 0..1 animation delta blend for LEFT arm chain (e.g. free left arm on SfMielsie). */
  leftArmDeltaBlend?: number;
  /** Optional independent 0..1 animation delta blend for RIGHT arm chain (e.g. hat-holding right arm on SfMielsie). */
  rightArmDeltaBlend?: number;
  /** Optional 0..1 animation delta blend for head/neck bones (keeps beret-touching hands synchronized). */
  headDeltaBlend?: number;
  /** 0..1 animation delta blend for leg & hip bones (1.0 = full Mixamo, 0.22 = prowling crouch). */
  legDeltaBlend?: number;
}

export const CANONICAL_LIMB_CHILD: Record<string, { child: string; dir: [number, number, number] }> = {
  leftarm: { child: 'leftforearm', dir: [1, 0, 0] },
  leftforearm: { child: 'lefthand', dir: [1, 0, 0] },
  rightarm: { child: 'rightforearm', dir: [-1, 0, 0] },
  rightforearm: { child: 'righthand', dir: [-1, 0, 0] },
  leftupleg: { child: 'leftleg', dir: [0, -1, 0] },
  leftleg: { child: 'leftfoot', dir: [0, -1, 0] },
  rightupleg: { child: 'rightleg', dir: [0, -1, 0] },
  rightleg: { child: 'rightfoot', dir: [0, -1, 0] },
};

export const LIMB_OFFSET_PARENT: Record<string, string> = {
  leftforearm: 'leftarm',
  lefthand: 'leftforearm',
  rightforearm: 'rightarm',
  righthand: 'rightforearm',
  leftleg: 'leftupleg',
  leftfoot: 'leftleg',
  lefttoebase: 'leftfoot',
  rightleg: 'rightupleg',
  rightfoot: 'rightleg',
  righttoebase: 'rightfoot',
};

/**
 * Computes per-limb world bind-pose deviation quaternions A_bone from canonical Y-up (+Z forward) T-pose
 * so A-pose skeletons (arms hanging -45°..-80° down) retarget to T-pose Mixamo animations with ZERO
 * arm-through-ribs folding or T-Rex elbow distortion!
 */
export function extractBindPoseOffsets(
  modelRoot: THREE.Object3D,
  includeArms: boolean | 'leftOnly' | 'rightOnly' = true,
  includeLegs = true
): Map<string, THREE.Quaternion> {
  modelRoot.updateMatrixWorld(true);
  const byNorm = new Map<string, THREE.Object3D>();
  modelRoot.traverse((obj) => {
    if (!obj.name) return;
    const norm = normalizeBoneName(obj.name);
    if (!byNorm.has(norm)) byNorm.set(norm, obj);
  });

  const offsets = new Map<string, THREE.Quaternion>();
  const pA = new THREE.Vector3();
  const pB = new THREE.Vector3();
  const actualDir = new THREE.Vector3();
  const canonDir = new THREE.Vector3();

  for (const [boneKey, spec] of Object.entries(CANONICAL_LIMB_CHILD)) {
    const isArm = boneKey.includes('arm');
    if (isArm) {
      if (includeArms === false) continue;
      if (includeArms === 'leftOnly' && !boneKey.startsWith('left')) continue;
      if (includeArms === 'rightOnly' && !boneKey.startsWith('right')) continue;
    } else if (!includeLegs) {
      continue;
    }
    const boneObj = byNorm.get(boneKey);
    const childObj = byNorm.get(spec.child);
    if (!boneObj || !childObj) continue;
    boneObj.getWorldPosition(pA);
    childObj.getWorldPosition(pB);
    actualDir.subVectors(pB, pA);
    if (actualDir.lengthSq() < 1e-6) continue;
    actualDir.normalize();
    canonDir.set(spec.dir[0], spec.dir[1], spec.dir[2]);
    // Shortest world rotation taking canonical T-pose direction -> actual bind-pose direction
    const aQ = new THREE.Quaternion().setFromUnitVectors(canonDir, actualDir);
    offsets.set(boneKey, aQ);
  }
  return offsets;
}

/**
 * Retargets a Mixamo Y-up (+Z forward) FBX animation clip onto Mixamo GLB, VRM 0.x (-Z forward),
 * OR VRM 1.0 / Blender A-pose (+Z forward with arbitrary bind-pose rest rotations):
 * - VRM 0.x: W_parent * q_anim * inv(W_bone), conjugated by R_y(π) -> (-x, +y, -z, +w)
 * - VRM 1.0 + A-pose telescoping: inv(T_parent) * (A_parent * D_mix * inv(A_bone)) * T_bone
 */
export function retargetClipForModel(
  sourceClip: THREE.AnimationClip,
  clipName: string,
  boneMap: Map<string, string>,
  hipsRestOffset: THREE.Quaternion | null,
  vrmMode: boolean | VrmSpecVersion = false,
  mixamoRestPose?: MixamoRestPoseData,
  targetRestPose?: MixamoRestPoseData,
  options?: RetargetOptions
): THREE.AnimationClip {
  const spec: VrmSpecVersion = vrmMode === true ? 'vrm0' : vrmMode === false ? 'none' : vrmMode;
  const newTracks: THREE.KeyframeTrack[] = [];
  const tmpQ = new THREE.Quaternion();
  const outQ = new THREE.Quaternion();
  const finalQ = new THREE.Quaternion();
  const identityQ = new THREE.Quaternion();
  const bindOffsets = options?.bindPoseOffsets;
  const armDeltaBlend = options?.armDeltaBlend ?? 1.0;
  const leftArmDeltaBlend = options?.leftArmDeltaBlend ?? armDeltaBlend;
  const rightArmDeltaBlend = options?.rightArmDeltaBlend ?? armDeltaBlend;
  const headDeltaBlend = options?.headDeltaBlend;
  const legDeltaBlend = options?.legDeltaBlend ?? 1.0;

  const getEffectiveBindOffset = (boneKey: string): THREE.Quaternion | null => {
    if (!bindOffsets) return null;
    let cur: string | undefined = boneKey;
    while (cur) {
      const hit = bindOffsets.get(cur);
      if (hit) return hit;
      cur = LIMB_OFFSET_PARENT[cur];
    }
    return null;
  };

  for (const track of sourceClip.tracks) {
    const dotIdx = track.name.lastIndexOf('.');
    if (dotIdx <= 0) continue;
    const rawBone = track.name.slice(0, dotIdx);
    const prop = track.name.slice(dotIdx + 1);

    if (prop !== 'quaternion') continue;

    const norm = normalizeBoneName(rawBone);
    const targetBone = boneMap.get(norm);
    if (!targetBone) continue;

    const cloned = track.clone();
    cloned.name = `${targetBone}.${prop}`;

    if (spec === 'vrm0' || spec === 'vrm1') {
      const parentW = mixamoRestPose?.parentRestWorld.get(norm) ?? identityQ;
      const boneW = mixamoRestPose?.boneRestWorld.get(norm) ?? identityQ;
      const boneWInv = boneW.clone().invert();
      const targetParentWInv = (targetRestPose?.parentRestWorld.get(norm) ?? identityQ).clone().invert();
      const targetBoneW = targetRestPose?.boneRestWorld.get(norm) ?? identityQ;

      const parentOffsetKey = LIMB_OFFSET_PARENT[norm];
      const aParent = parentOffsetKey ? getEffectiveBindOffset(parentOffsetKey) : null;
      // Terminal bones (hands, feet, toes) inherit their parent limb's bind offset so conjugation
      // A_parent * D_mix * inv(A_parent) preserves neutral wrist/ankle alignment instead of snapping by -70°!
      const aBone = getEffectiveBindOffset(norm);
      const aBoneInv = aBone ? aBone.clone().invert() : null;

      const isArmOrHand =
        norm.includes('shoulder') || norm.includes('arm') || norm.includes('hand');
      const isLeftArmBone = isArmOrHand && norm.startsWith('left');
      const isRightArmBone = isArmOrHand && norm.startsWith('right');
      const isHeadBone = norm === 'head' || norm === 'neck';
      const isLegBone =
        norm.includes('leg') || norm.includes('foot') || norm.includes('toe') || norm === 'hips';
      const deltaBlend = isLeftArmBone
        ? leftArmDeltaBlend
        : isRightArmBone
          ? rightArmDeltaBlend
          : isArmOrHand
            ? armDeltaBlend
            : isHeadBone && headDeltaBlend !== undefined
              ? headDeltaBlend
              : isLegBone
                ? legDeltaBlend
                : Math.min(1.0, Math.max(leftArmDeltaBlend, rightArmDeltaBlend, legDeltaBlend) + 0.35);

      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        tmpQ.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        // 1. Strip Mixamo bind orientation into world T-pose delta: W_parent * q_anim * inv(W_bone)
        outQ.copy(parentW).multiply(tmpQ).multiply(boneWInv);
        if (deltaBlend < 0.999) {
          // Soften extreme T-pose deltas for crouched/hands-on-prop sculpts
          outQ.slerp(identityQ, 1.0 - deltaBlend);
        }
        // 1b. Telescoping A-pose bind correction: A_parent * D_mix * inv(A_bone)
        if (aParent) {
          outQ.premultiply(aParent);
        }
        if (aBoneInv) {
          outQ.multiply(aBoneInv);
        }
        if (spec === 'vrm0') {
          // 2a. Conjugate R_y(π) * outQ * R_y(-π) = (-x, +y, -z, +w) for VRM 0.x (-Z forward)
          outQ.set(-outQ.x, outQ.y, -outQ.z, outQ.w);
        }
        // 2b. Express in target skeleton's local bind pose frame (preserves VRM 1.0 / Blender bone rolls!)
        if (targetRestPose) {
          finalQ.copy(targetParentWInv).multiply(outQ).multiply(targetBoneW);
          vals[i] = finalQ.x;
          vals[i + 1] = finalQ.y;
          vals[i + 2] = finalQ.z;
          vals[i + 3] = finalQ.w;
        } else {
          vals[i] = outQ.x;
          vals[i + 1] = outQ.y;
          vals[i + 2] = outQ.z;
          vals[i + 3] = outQ.w;
        }
      }
    } else if (norm === 'hips' && hipsRestOffset) {
      const vals = cloned.values;
      for (let i = 0; i < vals.length; i += 4) {
        tmpQ.set(vals[i], vals[i + 1], vals[i + 2], vals[i + 3]);
        outQ.copy(hipsRestOffset).multiply(tmpQ);
        vals[i] = outQ.x;
        vals[i + 1] = outQ.y;
        vals[i + 2] = outQ.z;
        vals[i + 3] = outQ.w;
      }
    }

    newTracks.push(cloned);
  }

  return new THREE.AnimationClip(clipName, sourceClip.duration, newTracks);
}
