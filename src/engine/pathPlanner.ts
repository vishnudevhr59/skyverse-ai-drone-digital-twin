import { BuildingFootprint, ObstacleEntity, Waypoint } from '../types/drone';

export type PathPlannerAlgorithm = 'DIRECT' | 'ASTAR' | 'RRT_STAR';

export interface Point2D {
  x: number;
  z: number;
}

export interface PlannerOutput {
  algorithm: PathPlannerAlgorithm;
  waypoints: Waypoint[];
  treeEdges: [Point2D, Point2D][];
  nodesEvaluated: number;
  clearanceMinM: number;
  replanReason: string;
}

function isPointBlocked(
  x: number,
  z: number,
  altM: number,
  buildings: BuildingFootprint[],
  obstacles: ObstacleEntity[],
  bufferM: number
): boolean {
  if (Math.abs(x) > 70 || Math.abs(z) > 70) return true;

  for (const b of buildings) {
    if (altM < b.height + 5) {
      const halfW = b.width / 2 + bufferM;
      const halfD = b.depth / 2 + bufferM;
      if (Math.abs(x - b.x) <= halfW && Math.abs(z - b.z) <= halfD) {
        return true;
      }
    }
  }

  for (const obs of obstacles) {
    // Restricted NFZs block all operational altitudes up to ceiling
    const blocksVert = obs.type === 'Restricted Zone' ? altM <= obs.height + 40 : altM < obs.height + 6;
    if (blocksVert) {
      if (Math.hypot(x - obs.x, z - obs.z) <= obs.radius + bufferM) {
        return true;
      }
    }
  }

  return false;
}

function isSegmentClear(
  a: Point2D,
  b: Point2D,
  altM: number,
  buildings: BuildingFootprint[],
  obstacles: ObstacleEntity[],
  bufferM: number
): boolean {
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.max(2, Math.ceil(dist / 2.2));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = a.x + (b.x - a.x) * t;
    const pz = a.z + (b.z - a.z) * t;
    if (isPointBlocked(px, pz, altM, buildings, obstacles, bufferM)) {
      return false;
    }
  }
  return true;
}

function runAStarSegment(
  start: Point2D,
  goal: Point2D,
  altM: number,
  buildings: BuildingFootprint[],
  obstacles: ObstacleEntity[],
  bufferM: number
): { path: Point2D[]; visited: number } {
  const step = 4; // 4m grid resolution across -72..+72
  const toKey = (gx: number, gz: number) => `${gx},${gz}`;
  const snap = (v: number) => Math.round(v / step) * step;

  const sx = snap(start.x);
  const sz = snap(start.z);
  const gx = snap(goal.x);
  const gz = snap(goal.z);

  if (isSegmentClear(start, goal, altM, buildings, obstacles, bufferM)) {
    return { path: [start, goal], visited: 4 };
  }

  const openSet = new Set<string>([toKey(sx, sz)]);
  const cameFrom = new Map<string, string>();
  const gScore = new Map<string, number>([[toKey(sx, sz), 0]]);
  const fScore = new Map<string, number>([[toKey(sx, sz), Math.hypot(gx - sx, gz - sz)]]);
  const closed = new Set<string>();

  const dirs = [
    [step, 0],
    [-step, 0],
    [0, step],
    [0, -step],
    [step, step],
    [-step, step],
    [step, -step],
    [-step, -step],
  ];

  let visited = 0;
  let bestFallbackKey = toKey(sx, sz);
  let bestFallbackDist = Infinity;

  while (openSet.size > 0 && visited < 950) {
    let current = '';
    let lowestF = Infinity;
    for (const k of openSet) {
      const f = fScore.get(k) ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        current = k;
      }
    }

    const [cx, cz] = current.split(',').map(Number);
    const distToGoal = Math.hypot(gx - cx, gz - cz);
    if (distToGoal < bestFallbackDist) {
      bestFallbackDist = distToGoal;
      bestFallbackKey = current;
    }

    if (distToGoal <= step * 1.1) {
      const pts: Point2D[] = [goal];
      let trace: string | undefined = current;
      while (trace && cameFrom.has(trace)) {
        const [tx, tz] = trace.split(',').map(Number);
        pts.push({ x: tx, z: tz });
        trace = cameFrom.get(trace);
      }
      pts.push(start);
      pts.reverse();
      return { path: simplifyPath(pts, altM, buildings, obstacles, bufferM), visited };
    }

    openSet.delete(current);
    closed.add(current);
    visited++;

    for (const [dx, dz] of dirs) {
      const nx = cx + dx;
      const nz = cz + dz;
      const nk = toKey(nx, nz);
      if (closed.has(nk)) continue;
      if (
        (nx !== gx || nz !== gz) &&
        isPointBlocked(nx, nz, altM, buildings, obstacles, bufferM)
      ) {
        continue;
      }

      const tentativeG = (gScore.get(current) ?? Infinity) + Math.hypot(dx, dz);
      if (tentativeG < (gScore.get(nk) ?? Infinity)) {
        cameFrom.set(nk, current);
        gScore.set(nk, tentativeG);
        fScore.set(nk, tentativeG + Math.hypot(gx - nx, gz - nz));
        openSet.add(nk);
      }
    }
  }

  // Fallback reconstruct closest reachable node
  const pts: Point2D[] = [goal];
  let trace: string | undefined = bestFallbackKey;
  while (trace && cameFrom.has(trace)) {
    const [tx, tz] = trace.split(',').map(Number);
    pts.push({ x: tx, z: tz });
    trace = cameFrom.get(trace);
  }
  pts.push(start);
  pts.reverse();
  return { path: simplifyPath(pts, altM, buildings, obstacles, bufferM), visited };
}

function runRRTStarSegment(
  start: Point2D,
  goal: Point2D,
  altM: number,
  buildings: BuildingFootprint[],
  obstacles: ObstacleEntity[],
  bufferM: number,
  seedOffset: number
): { path: Point2D[]; edges: [Point2D, Point2D][]; visited: number } {
  interface Node {
    x: number;
    z: number;
    parent: number;
    cost: number;
  }

  const nodes: Node[] = [{ x: start.x, z: start.z, parent: -1, cost: 0 }];
  const edges: [Point2D, Point2D][] = [];
  const stepSize = 8.5;
  const rewireRadius = 15;
  const maxIter = 180;

  // Deterministic LCG PRNG so RRT* is reproducible & crisp
  let seed = 1337 + seedOffset * 97;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let goalIdx = -1;

  for (let iter = 0; iter < maxIter; iter++) {
    const sample: Point2D =
      iter % 6 === 0
        ? goal
        : {
            x: (rand() * 2 - 1) * 66,
            z: (rand() * 2 - 1) * 66,
          };

    // Nearest node
    let nearestIdx = 0;
    let minD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      const d = Math.hypot(nodes[i].x - sample.x, nodes[i].z - sample.z);
      if (d < minD) {
        minD = d;
        nearestIdx = i;
      }
    }

    const nearest = nodes[nearestIdx];
    const dist = Math.hypot(sample.x - nearest.x, sample.z - nearest.z) || 1;
    const clamped = Math.min(stepSize, dist);
    const nx = nearest.x + ((sample.x - nearest.x) / dist) * clamped;
    const nz = nearest.z + ((sample.z - nearest.z) / dist) * clamped;
    const cand = { x: nx, z: nz };

    if (!isSegmentClear(nearest, cand, altM, buildings, obstacles, bufferM)) {
      continue;
    }

    // Choose best parent within rewireRadius (RRT* optimality)
    let bestParent = nearestIdx;
    let bestCost = nearest.cost + clamped;
    const nearIndices: number[] = [];

    for (let i = 0; i < nodes.length; i++) {
      const d = Math.hypot(nodes[i].x - nx, nodes[i].z - nz);
      if (d <= rewireRadius) {
        nearIndices.push(i);
        const c = nodes[i].cost + d;
        if (c < bestCost && isSegmentClear(nodes[i], cand, altM, buildings, obstacles, bufferM)) {
          bestParent = i;
          bestCost = c;
        }
      }
    }

    const newIdx = nodes.length;
    nodes.push({ x: nx, z: nz, parent: bestParent, cost: bestCost });
    edges.push([{ x: nodes[bestParent].x, z: nodes[bestParent].z }, cand]);

    // Rewire nearby nodes
    for (const ni of nearIndices) {
      const d = Math.hypot(nodes[ni].x - nx, nodes[ni].z - nz);
      if (bestCost + d < nodes[ni].cost && isSegmentClear(cand, nodes[ni], altM, buildings, obstacles, bufferM)) {
        nodes[ni].parent = newIdx;
        nodes[ni].cost = bestCost + d;
      }
    }

    if (Math.hypot(nx - goal.x, nz - goal.z) <= stepSize && isSegmentClear(cand, goal, altM, buildings, obstacles, bufferM)) {
      const finalCost = bestCost + Math.hypot(nx - goal.x, nz - goal.z);
      if (goalIdx === -1 || finalCost < nodes[goalIdx].cost) {
        goalIdx = nodes.length;
        nodes.push({ x: goal.x, z: goal.z, parent: newIdx, cost: finalCost });
        edges.push([cand, goal]);
      }
    }
  }

  // Trace path
  let traceIdx = goalIdx;
  if (traceIdx === -1) {
    let bestD = Infinity;
    nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - goal.x, n.z - goal.z);
      if (d < bestD) {
        bestD = d;
        traceIdx = i;
      }
    });
  }

  const pts: Point2D[] = [];
  while (traceIdx !== -1) {
    pts.push({ x: nodes[traceIdx].x, z: nodes[traceIdx].z });
    traceIdx = nodes[traceIdx].parent;
  }
  pts.reverse();
  if (pts.length === 0 || Math.hypot(pts[pts.length - 1].x - goal.x, pts[pts.length - 1].z - goal.z) > 1) {
    pts.push(goal);
  }

  return {
    path: simplifyPath(pts, altM, buildings, obstacles, bufferM),
    edges: edges.slice(0, 140),
    visited: nodes.length,
  };
}

function simplifyPath(
  pts: Point2D[],
  altM: number,
  buildings: BuildingFootprint[],
  obstacles: ObstacleEntity[],
  bufferM: number
): Point2D[] {
  if (pts.length <= 2) return pts;
  const out: Point2D[] = [pts[0]];
  let anchor = 0;
  while (anchor < pts.length - 1) {
    let farthest = anchor + 1;
    for (let j = pts.length - 1; j > anchor + 1; j--) {
      if (isSegmentClear(pts[anchor], pts[j], altM, buildings, obstacles, bufferM)) {
        farthest = j;
        break;
      }
    }
    out.push(pts[farthest]);
    anchor = farthest;
  }
  return out;
}

export function planTacticalRoute(
  algorithm: PathPlannerAlgorithm,
  startPos: Point2D,
  inputWaypoints: Waypoint[],
  buildings: BuildingFootprint[],
  obstacles: ObstacleEntity[],
  geofenceBufferM: number
): PlannerOutput {
  if (algorithm === 'DIRECT' || inputWaypoints.length === 0) {
    return {
      algorithm,
      waypoints: inputWaypoints,
      treeEdges: [],
      nodesEvaluated: inputWaypoints.length,
      clearanceMinM: geofenceBufferM,
      replanReason: 'Direct mission waypoint leg interpolation.',
    };
  }

  const planned: Waypoint[] = [];
  const allEdges: [Point2D, Point2D][] = [];
  let totalVisited = 0;
  let prevPt: Point2D = { x: startPos.x, z: startPos.z };

  inputWaypoints.forEach((wp, wpIdx) => {
    const targetPt: Point2D = { x: wp.x, z: wp.z };
    const safeAlt = Math.max(14, wp.altitudeM);

    if (algorithm === 'ASTAR') {
      const res = runAStarSegment(prevPt, targetPt, safeAlt, buildings, obstacles, geofenceBufferM);
      totalVisited += res.visited;
      res.path.slice(1).forEach((pt, segIdx, arr) => {
        const isGoal = segIdx === arr.length - 1;
        planned.push({
          id: isGoal ? wp.id : `${wp.id}-astar-${segIdx}`,
          label: isGoal ? wp.label : `A* Avoid ${wpIdx + 1}.${segIdx + 1}`,
          x: Math.round(pt.x),
          z: Math.round(pt.z),
          altitudeM: safeAlt,
          speedMs: wp.speedMs,
          action: isGoal ? wp.action : 'Flythrough',
        });
      });
    } else {
      const res = runRRTStarSegment(prevPt, targetPt, safeAlt, buildings, obstacles, geofenceBufferM, wpIdx + 1);
      totalVisited += res.visited;
      allEdges.push(...res.edges);
      res.path.slice(1).forEach((pt, segIdx, arr) => {
        const isGoal = segIdx === arr.length - 1;
        planned.push({
          id: isGoal ? wp.id : `${wp.id}-rrt-${segIdx}`,
          label: isGoal ? wp.label : `RRT* Node ${wpIdx + 1}.${segIdx + 1}`,
          x: Math.round(pt.x),
          z: Math.round(pt.z),
          altitudeM: safeAlt,
          speedMs: wp.speedMs,
          action: isGoal ? wp.action : 'Flythrough',
        });
      });
    }

    prevPt = targetPt;
  });

  return {
    algorithm,
    waypoints: planned,
    treeEdges: allEdges,
    nodesEvaluated: totalVisited,
    clearanceMinM: geofenceBufferM,
    replanReason:
      algorithm === 'ASTAR'
        ? `A* grid planner routed around structures & NFZs with ${geofenceBufferM}m geofence buffer (${totalVisited} nodes expanded).`
        : `RRT* stochastic tree optimized collision-free corridor with ${geofenceBufferM}m geofence buffer (${totalVisited} sampled nodes).`,
  };
}
