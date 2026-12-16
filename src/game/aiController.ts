import {
  GateOption,
  INGREDIENT_CATALOG,
  IngredientType,
  MissionSnapshot,
  ObstacleType,
  SpecialEventInfo,
} from './types';

export const AI_LANE_CENTERS = [-2.2, 0, 2.2] as const;

const GREEN_SET = new Set<IngredientType>(['lettuce', 'cucumber', 'pickle']);
const MEAT_SET = new Set<IngredientType>(['patty', 'bacon', 'chicken', 'sausage']);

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
  activeRequestType?: IngredientType | null;
  forbiddenIngredients: IngredientType[];
  specialEvent?: SpecialEventInfo | null;
  stackCount: number;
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
  for (const offset of [-0.11, -0.05, 0, 0.05, 0.11]) {
    const t = Math.max(0, elapsedTime + tAhead + offset);
    const cycle = (Math.sin(t * 2.5 + o.phase) + 1) * 0.5;
    const y = 0.58 + cycle * 1.48;
    if (y <= 1.48) return true;
  }
  return false;
}

function isIngredientDisallowed(
  type: IngredientType,
  forbiddenSet: Set<IngredientType>,
  specialEvent?: SpecialEventInfo | null,
): boolean {
  if (INGREDIENT_CATALOG[type].category === 'bad') return true;
  if (forbiddenSet.has(type)) return true;
  if (specialEvent?.type === 'green_only' && !GREEN_SET.has(type)) return true;
  if (specialEvent?.type === 'meat_only' && !MEAT_SET.has(type)) return true;
  if (specialEvent?.type === 'no_cheese' && type === 'cheese') return true;
  if (specialEvent?.type === 'no_chilli_rage' && type === 'chilli') return true;
  return false;
}

function evaluateGateScore(
  opt: GateOption,
  mission: MissionSnapshot,
  stackedTypes: IngredientType[],
  forbiddenSet: Set<IngredientType>,
  activeRequestType?: IngredientType | null,
  specialEvent?: SpecialEventInfo | null,
): number {
  if (opt.kind === 'add_ingredient' && opt.ingredient && isIngredientDisallowed(opt.ingredient, forbiddenSet, specialEvent)) {
    return -2400;
  }
  if (opt.kind === 'multiply_ingredient' && opt.ingredient && isIngredientDisallowed(opt.ingredient, forbiddenSet, specialEvent)) {
    return -2400;
  }
  if (
    opt.kind === 'add_combo' &&
    opt.comboIngredients &&
    opt.comboIngredients.some((t) => isIngredientDisallowed(t, forbiddenSet, specialEvent))
  ) {
    return -2200;
  }

  const needed = new Set(
    mission.targets.filter((t) => !t.completed).map((t) => t.type),
  );
  const needTall =
    specialEvent?.type === 'sky_tall' && stackedTypes.length < (specialEvent.minStack ?? 16);

  if (needed.size === 0 && !needTall) {
    return opt.positive ? 40 : -500;
  }
  if (opt.kind === 'add_ingredient' && opt.ingredient) {
    if (activeRequestType && opt.ingredient === activeRequestType) return 2400;
    return needed.has(opt.ingredient) ? 750 : needTall ? 600 : 35;
  }
  if (opt.kind === 'multiply_ingredient' && opt.ingredient) {
    if (activeRequestType && opt.ingredient === activeRequestType) {
      return stackedTypes.includes(opt.ingredient) ? 2600 : 1850;
    }
    if (needed.has(opt.ingredient)) {
      const hasAny = stackedTypes.includes(opt.ingredient);
      return hasAny ? 950 : 650;
    }
    return needTall ? 450 : 40;
  }
  if (opt.kind === 'add_combo' && opt.comboIngredients) {
    const hasActive = Boolean(activeRequestType && opt.comboIngredients.includes(activeRequestType));
    const matches = opt.comboIngredients.filter((t) => needed.has(t)).length;
    if (hasActive) return 2000 + matches * 250;
    return matches > 0 ? 680 + matches * 220 : needTall ? 550 : 35;
  }
  if (opt.kind === 'multiply_stack') {
    if (stackedTypes.some((t) => isIngredientDisallowed(t, forbiddenSet, specialEvent))) {
      return -1200;
    }
    const hasActiveInStack = Boolean(activeRequestType && stackedTypes.includes(activeRequestType));
    const stackedNeeded = stackedTypes.filter((t) => needed.has(t)).length;
    if (needTall) return 1600;
    if (hasActiveInStack) return 1850;
    return stackedNeeded > 0 ? 900 + Math.min(stackedNeeded * 120, 500) : 60;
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
    activeRequestType,
    forbiddenIngredients,
    specialEvent,
    stackCount,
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

  const forbiddenSet = new Set<IngredientType>(forbiddenIngredients);

  const remainingMap = new Map<IngredientType, number>();
  for (const t of mission.targets) {
    if (t.remaining > 0) {
      remainingMap.set(t.type, t.remaining);
    }
  }

  const needSkyTall =
    specialEvent?.type === 'sky_tall' && stackCount < (specialEvent.minStack ?? 16);
  const safeFinishMode = mission.allIngredientsCollected && !needSkyTall;

  const laneScores: number[] = [0, 0, 0];
  const laneImmediateDanger: boolean[] = [false, false, false];
  const laneNearBlocked: boolean[] = [false, false, false];
  const laneJumpRequired: boolean[] = [false, false, false];
  const laneHasMissionItem: boolean[] = [false, false, false];

  for (let laneIdx = 0; laneIdx < 3; laneIdx++) {
    const laneX = AI_LANE_CENTERS[laneIdx];
    let score = 0;

    // 1. Evaluate transition corridor safety (prevent cutting diagonally across hazards or bad/forbidden items)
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
        if (!isIngredientDisallowed(c.type, forbiddenSet, specialEvent)) continue;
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

    // 3. Evaluate Obstacles in this lane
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
          laneJumpRequired[laneIdx] = true;
        }
      }
    }

    // 4. Evaluate Collectibles (Mission Priority + Forbidden/Bad Avoidance)
    for (const c of collectibles) {
      if (c.collected) continue;
      const dist = playerZ - c.z;
      if (dist < -0.05 || dist > lookahead) continue;
      if (Math.abs(laneX - c.x) > 1.04) continue;

      const meta = INGREDIENT_CATALOG[c.type];
      if (isIngredientDisallowed(c.type, forbiddenSet, specialEvent)) {
        const proximity = 1 / (1 + Math.max(0, dist) * 0.24);
        score -= 11500 * proximity;
        if (dist <= dangerDist) laneImmediateDanger[laneIdx] = true;
        if (dist <= nearSafeDist) laneNearBlocked[laneIdx] = true;
        continue;
      }

      if (safeFinishMode) {
        if (meta.spicy && !spicyTolerant) {
          score -= 1800 / (1 + Math.max(0, dist) * 0.15);
        } else if (mission.targets.length > 0 && !remainingMap.has(c.type)) {
          score -= 1400 / (1 + Math.max(0, dist) * 0.15);
        } else if (!laneImmediateDanger[laneIdx]) {
          score += 12 / (1 + Math.max(0, dist) * 0.2);
        }
        continue;
      }

      const rem = remainingMap.get(c.type) ?? 0;
      const isPartOfOrder = mission.targets.some((t) => t.type === c.type);
      if (activeRequestType && c.type === activeRequestType && rem > 0) {
        laneHasMissionItem[laneIdx] = true;
        const rareBoost = meta.category === 'special' ? 420 : 0;
        const urgency = 3200 + rem * 180 + rareBoost;
        score += urgency / (1 + Math.max(0, dist) * 0.07);
      } else if (rem > 0) {
        if (!activeRequestType) {
          laneHasMissionItem[laneIdx] = true;
          const rareBoost = meta.category === 'special' ? 420 : 0;
          const urgency = 1350 + rem * 150 + rareBoost;
          score += urgency / (1 + Math.max(0, dist) * 0.08);
        } else {
          score += 120 / (1 + Math.max(0, dist) * 0.14);
        }
      } else if (needSkyTall) {
        laneHasMissionItem[laneIdx] = true;
        score += 650 / (1 + Math.max(0, dist) * 0.09);
      } else if (mission.targets.length > 0 && !isPartOfOrder) {
        // Strictly avoid non-requested toppings so wrong ingredients are never hit
        score -= 2200 / (1 + Math.max(0, dist) * 0.14);
        if (dist <= nearSafeDist) laneNearBlocked[laneIdx] = true;
      } else if (meta.spicy && !spicyTolerant) {
        score -= 1250 / (1 + Math.max(0, dist) * 0.14);
      } else if (meta.category === 'special') {
        score += 36 / (1 + Math.max(0, dist) * 0.14);
      } else {
        score += 24 / (1 + Math.max(0, dist) * 0.2);
      }
    }

    // 5. Evaluate Choice Gates
    for (const gt of gates) {
      if (gt.triggered) continue;
      const dist = playerZ - gt.z;
      if (dist < 0 || dist > 22) continue;
      const opt = laneX < 0 ? gt.left : gt.right;
      const gateVal = evaluateGateScore(
        opt,
        mission,
        stackedTypes,
        forbiddenSet,
        activeRequestType,
        specialEvent,
      );
      score += gateVal / (1 + dist * 0.09);
    }

    // 6. Boost Pad Preference
    const boostWeight = specialEvent?.type === 'speed_rush' ? 280 : 55;
    if (!safeFinishMode || specialEvent?.type === 'speed_rush') {
      for (const bp of boostPads) {
        if (bp.triggered) continue;
        const dist = playerZ - bp.z;
        if (dist < 0 || dist > 16) continue;
        if (Math.abs(laneX - bp.x) < 0.9 && !laneImmediateDanger[laneIdx]) {
          score += boostWeight / (1 + dist * 0.12);
        }
      }
    }

    // 7. Strong Immediate Safe-Corridor Bonus
    if (!laneNearBlocked[laneIdx]) {
      score += 18000;
    }

    // 8. Center-safe preference in Safe Finish Mode
    if (safeFinishMode && laneIdx === 1) {
      score += 24;
    }

    // 9. Anti-Oscillation Hysteresis
    if (laneIdx === committedLane && !laneImmediateDanger[laneIdx] && !laneNearBlocked[laneIdx]) {
      score += commitTimer > 0 ? 220 : 120;
    }

    laneScores[laneIdx] = score;
  }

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
    actionLabel = 'Order complete · Safe to finish';
  } else if (laneImmediateDanger[committedLane] && switched) {
    actionLabel = 'Dodging bad item / obstacle';
  } else if (laneHasMissionItem[bestLane]) {
    actionLabel = needSkyTall
      ? 'Building sky-tall stack'
      : activeRequestType
        ? `Collecting ${INGREDIENT_CATALOG[activeRequestType].name.split(' ')[0]}`
        : 'Collecting customer order';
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
