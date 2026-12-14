/**
 * RÔLE : géométrie des liens SVG (courbes, U de boucle).
 * EXPOSE : window.AgentFlowLinkPath
 * NE PAS : lire state, toucher le DOM.
 */
(function (global) {
  var PORT_STEM = 18;
  var LOOP_U_RADIUS = 10;

  function buildCurvePath(from, to) {
    var x1 = from.x;
    var y1 = from.y;
    var x2 = to.x;
    var y2 = to.y;
    var outSide = from.side || 'right';
    var inSide = to.side || 'left';
    var stem = PORT_STEM;

    if (outSide === 'bottom' && inSide === 'left') {
      var down = Math.max(stem, (y2 - y1) * 0.45 + stem);
      return 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1 + down) + ', ' + (x2 - stem) + ' ' + y2 + ', ' + x2 + ' ' + y2;
    }
    if (outSide === 'right' && inSide === 'bottom') {
      var lift = Math.max(stem, (y2 - y1) * 0.4 + stem);
      return 'M' + x1 + ' ' + y1 + ' C ' + (x1 + stem) + ' ' + y1 + ', ' + x2 + ' ' + (y2 + lift) + ', ' + x2 + ' ' + y2;
    }
    if (outSide === 'bottom' && inSide === 'bottom') {
      var dip = Math.max(y1, y2) + stem * 1.6;
      return 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + dip + ', ' + x2 + ' ' + dip + ', ' + x2 + ' ' + y2;
    }

    if (outSide === 'bottom' || outSide === 'top') {
      var midY = y1 + (y2 - y1) / 2;
      if (outSide === 'bottom' && inSide === 'top') {
        if (y2 - y1 > 2 * stem) {
          midY = Math.max(y1 + stem, Math.min(y2 - stem, midY));
        }
      } else if (outSide === 'top' && inSide === 'bottom') {
        if (y1 - y2 > 2 * stem) {
          midY = Math.min(y1 - stem, Math.max(y2 + stem, midY));
        }
      }
      return 'M' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + midY + ', ' + x2 + ' ' + midY + ', ' + x2 + ' ' + y2;
    }

    var midX = x1 + (x2 - x1) / 2;
    if (outSide === 'right' && inSide === 'left') {
      if (x2 - x1 > 2 * stem) {
        midX = Math.max(x1 + stem, Math.min(x2 - stem, midX));
      }
    } else if (outSide === 'left' && inSide === 'right') {
      if (x1 - x2 > 2 * stem) {
        midX = Math.min(x1 - stem, Math.max(x2 + stem, midX));
      }
    }
    return 'M' + x1 + ' ' + y1 + ' C ' + midX + ' ' + y1 + ', ' + midX + ' ' + y2 + ', ' + x2 + ' ' + y2;
  }

  function pushOrthoPt(pts, x, y) {
    var last = pts[pts.length - 1];
    if (last && Math.abs(last.x - x) < 1 && Math.abs(last.y - y) < 1) return;
    pts.push({ x: x, y: y });
  }

  function roundedPolyline(pts, radius) {
    if (!pts || pts.length < 2) return '';
    var r = radius == null ? LOOP_U_RADIUS : radius;
    var d = 'M' + pts[0].x + ' ' + pts[0].y;
    if (pts.length === 2) {
      return d + ' L' + pts[1].x + ' ' + pts[1].y;
    }
    for (var i = 1; i < pts.length - 1; i++) {
      var prev = pts[i - 1];
      var curr = pts[i];
      var next = pts[i + 1];
      var inDx = curr.x - prev.x;
      var inDy = curr.y - prev.y;
      var outDx = next.x - curr.x;
      var outDy = next.y - curr.y;
      var inLen = Math.hypot(inDx, inDy) || 1;
      var outLen = Math.hypot(outDx, outDy) || 1;
      var rad = Math.min(r, inLen / 2, outLen / 2);
      var p1x = curr.x - (inDx / inLen) * rad;
      var p1y = curr.y - (inDy / inLen) * rad;
      var p2x = curr.x + (outDx / outLen) * rad;
      var p2y = curr.y + (outDy / outLen) * rad;
      d += ' L' + p1x + ' ' + p1y + ' Q' + curr.x + ' ' + curr.y + ' ' + p2x + ' ' + p2y;
    }
    var last = pts[pts.length - 1];
    d += ' L' + last.x + ' ' + last.y;
    return d;
  }

  function polylineMid(pts) {
    if (!pts || !pts.length) return { x: 0, y: 0 };
    if (pts.length === 1) return { x: pts[0].x, y: pts[0].y };
    var best = 0;
    var bestLen = -1;
    for (var i = 0; i < pts.length - 1; i++) {
      var len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
      if (len > bestLen) {
        bestLen = len;
        best = i;
      }
    }
    return {
      x: (pts[best].x + pts[best + 1].x) / 2,
      y: (pts[best].y + pts[best + 1].y) / 2
    };
  }

  function pathFromOrthoPts(pts) {
    return {
      d: roundedPolyline(pts, LOOP_U_RADIUS),
      routed: true,
      mid: polylineMid(pts)
    };
  }

  function buildLoopBodyPath(from, to) {
    var x1 = from.x;
    var y1 = from.y;
    var x2 = to.x;
    var y2 = to.y;
    var downY = y1 + PORT_STEM;
    var inX = x2 - PORT_STEM;
    var pts = [];
    pushOrthoPt(pts, x1, y1);
    pushOrthoPt(pts, x1, downY);
    pushOrthoPt(pts, inX, downY);
    pushOrthoPt(pts, inX, y2);
    pushOrthoPt(pts, x2, y2);
    return pathFromOrthoPts(pts);
  }

  function outgoingPortPoint(rect, sourcePort) {
    if (!rect) return null;
    if (rect.ports && sourcePort && rect.ports[sourcePort]) return rect.ports[sourcePort];
    if (sourcePort === 'body') return rect.bodyOut;
    if (sourcePort === 'done') return rect.doneOut;
    if (sourcePort === 'true') return rect.trueOut;
    if (sourcePort === 'false' || sourcePort === 'default') return rect.falseOut;
    return rect.right;
  }

  var api = {
    PORT_STEM: PORT_STEM,
    LOOP_U_RADIUS: LOOP_U_RADIUS,
    buildCurvePath: buildCurvePath,
    pushOrthoPt: pushOrthoPt,
    roundedPolyline: roundedPolyline,
    polylineMid: polylineMid,
    pathFromOrthoPts: pathFromOrthoPts,
    buildLoopBodyPath: buildLoopBodyPath,
    outgoingPortPoint: outgoingPortPoint
  };
  global.AgentFlowLinkPath = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
