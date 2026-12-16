import {
  GateOption,
  INGREDIENT_CATALOG,
  IngredientType,
  MissionSnapshot,
  ObstacleType,
} from './types';

export const AI_LANE_CENTERS = [-2.2, 0, 2.2] as const;

export interface AiCollectible {
  x: number;
  z: number;
  type: IngredientType;
  collected: boolean;
}

export interface AiObstacle {
  x: number;
  baseX: number;
  z: number;
  width: number;
  type: ObstacleType;
  hit: boolean;
  moveAmp: number;
  moveSpeed: number;
  phase: number;
}

export interface AiGap {
  zStart: number;
  zEnd: number;
  xMin: number;
  xMax: number;
}

export interface AiGate {
  z: number;
  left: GateOption;
  right: GateOption;
  triggered: boolean;
}

export interface AiBoostPad {
  x: number;
  z: number;
  triggered: boolean;
}

export interface AiPlannerInput {
  playerX: number;
  playerY: number;
  playerZ: number;
  forwardSpeed: number;
  elapsedTime: number;
  spicyTolerant: boolean;
  mission: MissionSnapshot;
  stackedTypes: IngredientType[];
  collectibles: AiCollectible[];
  obstacles: AiObstacle[];
  gaps: AiGap[];
  gates: AiGate[];
  boostPads: AiBoostPad[];
  committedLane: number;
  commitTimer: number;
}

export interface AiDecision {
  targetX: number;
  chosenLane: number;
  shouldJump: boolean;
  actionLabel: string;
  nextCommitTimer: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function predictObstacleX(o: AiObstacle, elapsedTime: number, tAhead: number): number {
  if (o.moveAmp <= 0) return o.x;
  return clamp(
    o.baseX + Math.sin((elapsedTime + tAhead) * o.moveSpeed + o.phase) * o.moveAmp,
    -2.75,
    2.75,
  );
}

function isCrusherDangerous(o: AiObstacle, elapsedTime: number, tAhead: number): boolean {
  if (o.type !== 'crusher') return true;
  // Crusher animates y = 0.58 + ((sin(t * 3.1 + phase) + 1) * 0.5) * 1.48, hits when y <= 1.38
  for (const offset of [-0.11, -0.05, 0, 0.05, 0.11]) {
    const t = Math.max(0, elapsedTime + tAhead + offset);
    const cycle = (Math.sin(t * 3.1 + o.phase) + 1) * 0.5;
    const y = 0.58 + cycle * 1.48;
    if (y <= 1.48) return true;
  }
  return false;
}

function evaluateGateScore(
  opt: GateOption,
  mission: MissionSnapshot,
  stackedTypes: IngredientType[],
): number {
  const needed = new Set(
    mission.targets.filter((t) => !t.completed).map((t) => t.type),
  );
  if (needed.size === 0) {
    return opt.positive ? 40 : -500;
  }
  if (opt.kind === 'add_ingredient' && opt.ingredient) {
    return needed.has(opt.ingredient) ? 1600 : 35;
  }
  if (opt.kind === 'multiply_ingredient' && opt.ingredient) {
    if (needed.has(opt.ingredient)) {
      const hasAny = stackedTypes.includes(opt.ingredient);
      return hasAny ? 1800 : 1200;
    }
    return 40;
  }
  if (opt.kind === 'add_combo' && opt.comboIngredients) {
    const matches = opt.comboIngredients.filter((t) => needed.has(t)).length;
    return matches > 0 ? 1100 + matches * 350 : 35;
  }
  if (opt.kind === 'multiply_stack') {
    const stackedNeeded = stackedTypes.filter((t) => needed.has(t)).length;
    return stackedNeeded > 0 ? 1200 + Math.min(stackedNeeded * 180, 700) : 60;
  }
  return 0;
}

export function computeAiDecision(input: AiPlannerInput): AiDecision {
  const {
    playerX,
    playerY,
    playerZ,
    forwardSpeed,
    elapsedTime,
    spicyTolerant,
    mission,
    stackedTypes,
    collectibles,
    obstacles,
    gaps,
    gates,
    boostPads,
    committedLane,
    commitTimer,
  } = input;

  const lookahead = Math.max(30, forwardSpeed * 1.75);
  const dangerDist = Math.max(11.5, forwardSpeed * 0.65);
  const nearSafeDist = Math.max(8.5, forwardSpeed * 0.42);
  const jumpMaxDist = Math.max(4.6, forwardSpeed * 0.34);
  const jumpMinDist = Math.max(0.8, forwardSpeed * 0.15);

  const remainingMap = new Map<IngredientType, number>();
  for (const t of mission.targets) {
    if (t.remaining > 0) {
      remainingMap.set(t.type, t.remaining);
    }
  }

  const safeFinishMode = mission.allIngredientsCollected;

  const laneScores: number[] = [0, 0, 0];
  const laneImmediateDanger: boolean[] = [false, false, false];
  const laneNearBlocked: boolean[] = [false, false, false];
  const laneJumpRequired: boolean[] = [false, false, false];
  const laneHasMissionItem: boolean[] = [false, false, false];

  for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
    const laneX = AI_LANE_CENTERS[laneIdx];
    let score = 0;

    // 1. Evaluate transition corridor safety (prevent cutting diagonally across a close hazard or rotten food)
    const minCrossX = Math.min(playerX, laneX);
    const maxCrossX = Math.max(playerX, laneX);
    const laneDelta = Math.abs(laneX - playerX);
    const crossDistLimit = Math.min(9.5, 2.0 + laneDelta * 1.35);

    if (laneDelta > 0.65) {
      for (const gp of gaps) {
        const dist = playerZ - gp.zStart;
        const distEnd = playerZ - gp.zEnd;
        if (dist <= crossDistLimit && distEnd >= 0.05 && playerY < 0.25) {
          const gapCenter = (gp.xMin + gp.xMax) * 0.5;
          if (gapCenter > minCrossX - 0.5 && gapCenter < maxCrossX + 0.5) {
            score -= 9500;
            laneImmediateDanger[laneIdx] = true;
            laneNearBlocked[laneIdx] = true;
          }
        }
      }
      for (const o of obstacles) {
        if (o.hit) continue;
        const dist = playerZ - o.z;
        if (dist >= 0.05 && dist <= crossDistLimit) {
          const tArr = Math.max(0, dist) / Math.max(forwardSpeed, 1);
          const predX = predictObstacleX(o, elapsedTime, tArr * 0.5);
          if (predX > minCrossX - 0.4 && predX < maxCrossX + 0.4) {
            if (o.type !== 'crusher' || isCrusherDangerous(o, elapsedTime, tArr * 0.5)) {
              score -= 8500;
              laneImmediateDanger[laneIdx] = true;
              laneNearBlocked[laneIdx] = true;
            }
          }
        }
      }
      for (const c of collectibles) {
        if (c.collected) continue;
        if (INGREDIENT_CATALOG[c.type].category !== 'bad') continue;
        const dist = playerZ - c.z;
        if (dist >= 0.05 && dist <= crossDistLimit * 0.8) {
          if (c.x > minCrossX - 0.38 && c.x < maxCrossX + 0.38) {
            score -= 6800;
            laneImmediateDanger[laneIdx] = true;
            laneNearBlocked[laneIdx] = true;
          }
        }
      }
    }

    // 2. Evaluate Track Gaps in this lane
    for (const gp of gaps) {
      const dist = playerZ - gp.zStart;
      const distEnd = playerZ - gp.zEnd;
      if (distEnd < -0.05 || dist > lookahead) continue;
      if (laneX >= gp.xMin - 0.5 && laneX <= gp.xMax + 0.5) {
        const proximity = 1 / (1 + Math.max(0, dist) * 0.24);
        score -= 14000 * proximity;
        if (dist <= dangerDist) laneImmediateDanger[laneIdx] = true;
        if (dist <= nearSafeDist) laneNearBlocked[laneIdx] = true;
        if (dist >= jumpMinDist && dist <= jumpMaxDist && playerY <= 0.05) {
          laneJumpRequired[laneIdx] = true;
        }
      }
    }

    // 3. Evaluate Obstacles in this lane (with moving X & crusher Y prediction)
    for (const o of obstacles) {
      if (o.hit) continue;
      const dist = playerZ - o.z;
      if (dist < -0.05 || dist > lookahead) continue;

      const tArr = Math.max(0, dist) / Math.max(forwardSpeed, 1);
      const predX = predictObstacleX(o, elapsedTime, tArr);
      const padWidth = o.width * 0.72 + (o.moveAmp > 0 ? 0.56 : 0.45);
      const nearNow = dist < 4.2 && Math.abs(laneX - o.x) < padWidth;
      const nearAtArrival =
        Math.abs(laneX - predX) < padWidth ||
        (o.moveAmp > 0 &&
          Math.abs(laneX - predictObstacleX(o, elapsedTime, Math.max(0, tArr - 0.08))) <
            padWidth) ||
        (o.moveAmp > 0 &&
          Math.abs(laneX - predictObstacleX(o, elapsedTime, tArr + 0.08)) < padWidth);

      if (nearNow || nearAtArrival) {
        if (o.type === 'crusher' && !isCrusherDangerous(o, elapsedTime, tArr)) {
          continue;
        }
        const proximity = 1 / (1 + Math.max(0, dist) * 0.24);
        const severity = o.type === 'wall' || o.type === 'crusher' ? 13500 : 11200;
        score -= severity * proximity;
        if (dist <= dangerDist) laneImmediateDanger[laneIdx] = true;
        if (dist <= nearSafeDist) laneNearBlocked[laneIdx] = true;
        if (
          dist >= jumpMinDist &&
          dist <= jumpMaxDist &&
          playerY <= 0.05 &&
          o.type !== 'wall' &&
          o.type !== 'crusher'
        ) {
          // Low obstacles (blade, knife, barrier, rotten, spinner, fire) can be cleared by jumping
          laneJumpRequired[laneIdx] = true;
        }
      }
    }

    // 4. Evaluate Collectibles (Mission Priority + Rotten Food Avoidance)
    for (const c of collectibles) {
      if (c.collected) continue;
      const dist = playerZ - c.z;
      if (dist < -0.05 || dist > lookahead) continue;
      if (Math.abs(laneX - c.x) > 1.04) continue;

      const meta = INGREDIENT_CATALOG[c.type];
      if (meta.category === 'bad') {
        const proximity = 1 / (1 + Math.max(0, dist) * 0.24);
        score -= 11500 * proximity;
        if (dist <= dangerDist) laneImmediateDanger[laneIdx] = true;
        if (dist <= nearSafeDist) laneNearBlocked[laneIdx] = true;
        continue;
      }

      if (safeFinishMode) {
        // Mission requirements complete: stay safe, avoid unwanted spicy hits
        if (meta.spicy && !spicyTolerant) {
          score -= 900 / (1 + Math.max(0, dist) * 0.15);
        } else if (!laneImmediateDanger[laneIdx]) {
          score += 12 / (1 + Math.max(0, dist) * 0.2);
        }
        continue;
      }

      const rem = remainingMap.get(c.type) ?? 0;
      if (rem > 0) {
        laneHasMissionItem[laneIdx] = true;
        const rareBoost = meta.category === 'special' ? 420 : 0;
        const urgency = 1250 + rem * 150 + rareBoost;
        score += urgency / (1 + Math.max(0, dist) * 0.08);
      } else if (meta.spicy && !spicyTolerant) {
        // Don't accidentally trigger spicy penalty if customer dislikes spice
        score -= 850 / (1 + Math.max(0, dist) * 0.14);
      } else if (meta.category === 'special') {
        score += 48 / (1 + Math.max(0, dist) * 0.14);
      } else {
        // Ignore unneeded regular ingredients unless lane is already tied & safe
        score += 4 / (1 + Math.max(0, dist) * 0.2);
      }
    }

    // 5. Evaluate Choice Gates
    for (const gt of gates) {
      if (gt.triggered) continue;
      const dist = playerZ - gt.z;
      if (dist < 0 || dist > 22) continue;
      const opt = laneX < 0 ? gt.left : gt.right;
      const gateVal = evaluateGateScore(opt, mission, stackedTypes);
      score += gateVal / (1 + dist * 0.09);
    }

    // 6. Mild Boost Pad Preference (when not immediately blocked)
    if (!safeFinishMode) {
      for (const bp of boostPads) {
        if (bp.triggered) continue;
        const dist = playerZ - bp.z;
        if (dist < 0 || dist > 16) continue;
        if (Math.abs(laneX - bp.x) < 0.9 && !laneImmediateDanger[laneIdx]) {
          score += 55 / (1 + dist * 0.12);
        }
      }
    }

    // 7. Strong Immediate Safe-Corridor Bonus (prevents distant hazards from masking an imminent wall/bad item)
    if (!laneNearBlocked[laneIdx]) {
      score += 18000;
    }

    // 8. Gentle preference for staying smooth / center-safe in Safe Finish Mode
    if (safeFinishMode && laneIdx === 1) {
      score += 24;
    }

    // 9. Anti-Oscillation Hysteresis
    if (laneIdx === committedLane && !laneImmediateDanger[laneIdx] && !laneNearBlocked[laneIdx]) {
      score += commitTimer > 0 ? 220 : 120;
    }

    laneScores[laneIdx] = score;
  }

  // Pick best lane with hysteresis threshold
  let bestLane = clamp(committedLane, 0, 2);
  let bestScore = laneScores[bestLane];
  for (let i = 0; i < 3; i++) {
    if (i === bestLane) continue;
    const switchThreshold =
      laneImmediateDanger[bestLane] || laneNearBlocked[bestLane] ? 0 : 65;
    if (laneScores[i] > bestScore + switchThreshold) {
      bestScore = laneScores[i];
      bestLane = i;
    }
  }

  const switched = bestLane !== committedLane;
  const nextCommitTimer = switched ? 0.24 : Math.max(0, commitTimer);
  const shouldJump = laneJumpRequired[bestLane];

  let actionLabel = 'Scanning track';
  if (shouldJump) {
    actionLabel = 'Jumping hazard';
  } else if (safeFinishMode) {
    actionLabel = 'Mission complete · Safe route to finish';
  } else if (laneImmediateDanger[committedLane] && switched) {
    actionLabel = 'Dodging obstacle';
  } else if (laneHasMissionItem[bestLane]) {
    actionLabel = 'Collecting mission ingredient';
  } else if (switched) {
    actionLabel = 'Optimizing route';
  } else {
    actionLabel = 'Cruising safe lane';
  }

  return {
    targetX: AI_LANE_CENTERS[bestLane],
    chosenLane: bestLane,
    shouldJump,
    actionLabel,
    nextCommitTimer,
  };
}
