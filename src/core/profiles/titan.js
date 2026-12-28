// titan: the Titan Foundation grammar (data-ref v5). The tier is read from
// the address itself. This is the 2.x classifyDataRef(), with the vocabulary
// Titan has added since: the list element (a list is addressed as a list) and the loop and
// form slot wrappers (data-ref 5.3), in core spec 1.1.
//
// 3.6.0 (STADIA-22) follows Titan 3.8: the element roles are Titan lint's
// closed content-role list (packages/lint/lint-foundation.mjs isContentRef,
// plus nav from the reader's ROLE_TYPE), kept with StadiaRef's own media and
// wrapper. A bare loop or form wrapper (pdp-related-loop) is a block, as
// Titan's reader files it.
//
// The page part may contain hyphens (e.g. team-v2, plan-def-110), so segment
// count alone can't decide the tier. The tail segments are fixed:
//   Element: an element noun, NN, NN (instance), then a non-numeric role;
//            the role may contain hyphens, and at least 2 segments stay before
//            the noun. Existing one-segment roles are checked before blocks;
//            hyphenated roles are checked after blocks, before sections.
//   Block:   segs[-2] ∈ BLOCK_TYPES, segs[-1] NN, at least 4 segments,
//            or segs[-1] ∈ WRAPPER_BLOCKS, at least 3 segments
//   Section: segs[-1] non-numeric, at least 2 segments
//   Anything else: unclassified
export const BLOCK_TYPES = {
  card: 1, row: 1, item: 1, tab: 1, slide: 1,
  step: 1, cell: 1, column: 1, panel: 1, quote: 1, entry: 1,
  loop: 1, form: 1
};
export const ELEMENT_NOUNS = {
  heading: 1, text: 1, richtext: 1, image: 1, img: 1, cta: 1, link: 1,
  button: 1, media: 1, embed: 1, video: 1, wrapper: 1, list: 1, nav: 1,
  product: 1, products: 1, meta: 1, spec: 1, item: 1
};
// A bare slot wrapper, with no number: <page>-<section>-loop.
export const WRAPPER_BLOCKS = { loop: 1, form: 1 };

function owns(map, key) {
  return Object.prototype.hasOwnProperty.call(map, key);
}

function matchElement(segs, hyphenated) {
  var twoDigit = /^\d{2}$/;
  var numeric = /^\d+$/;
  var roleSegment = /^[a-z0-9]+$/;
  var lastNoun = hyphenated ? segs.length - 5 : segs.length - 4;
  var firstNoun = hyphenated ? 2 : lastNoun;

  // Scan from the right so an address with more than one possible noun uses
  // the rightmost one. Two prefix segments (page and section) must remain.
  for (var i = lastNoun; i >= firstNoun; i--) {
    var role = segs.slice(i + 3);
    if (!owns(ELEMENT_NOUNS, segs[i]) || !twoDigit.test(segs[i + 1]) || !twoDigit.test(segs[i + 2])) continue;
    if (hyphenated) {
      if (role.length < 2 || role.some(function (segment) { return !roleSegment.test(segment); }) || numeric.test(role[role.length - 1])) continue;
    } else if (role.length !== 1 || numeric.test(role[0])) {
      continue;
    }
    return {
      prefix: segs.slice(0, i).join('-'),
      element: segs[i],
      number: segs[i + 1],
      instance: segs[i + 2],
      role: role.join('-')
    };
  }
  return null;
}

export function classifyTitan(ref) {
  if (!ref || typeof ref !== 'string') return 'unclassified';
  var segs = ref.split('-');
  var len = segs.length;
  if (len < 2) return 'unclassified';
  var twoDigit = /^\d{2}$/;
  var numeric = /^\d+$/;
  // Existing one-segment element check — needs at least 6 segments.
  if (len >= 6 && matchElement(segs, false)) return 'element';
  // Block check — needs at least 4 segments
  if (len >= 4) {
    var bNN = segs[len - 1];  // NN: /^\d{2}$/
    var bType = segs[len - 2]; // block-type in vocabulary
    if (twoDigit.test(bNN) && owns(BLOCK_TYPES, bType)) {
      return 'block';
    }
  }
  // Bare wrapper block — at least 3 segments, so a 2-segment ref stays a section
  if (len >= 3 && owns(WRAPPER_BLOCKS, segs[len - 1])) {
    return 'block';
  }
  // A hyphenated role is an element only after all of the existing checks.
  // Therefore only an address that used to reach the section fallback moves.
  if (len >= 7 && matchElement(segs, true)) return 'element';
  // Section check — last seg non-numeric, at least 2 segs
  if (!numeric.test(segs[len - 1])) {
    return 'section';
  }
  return 'unclassified';
}

export const titan = {
  name: 'titan',
  classify: function (address) {
    var tier = classifyTitan(address);
    return tier === 'unclassified' ? null : tier;
  },
  validate: function (address) {
    return classifyTitan(address) === 'unclassified' ? ["doesn't match the Titan grammar"] : [];
  },
  parse: function (address) {
    var segs = address.split('-');
    var len = segs.length;
    var twoDigit = /^\d{2}$/;
    var tier = classifyTitan(address);
    if (tier === 'element') {
      var element = matchElement(segs, false) || matchElement(segs, true);
      return { tier: tier, prefix: element.prefix, element: element.element, number: element.number, instance: element.instance, role: element.role };
    }
    if (tier === 'block' && !twoDigit.test(segs[len - 1])) {
      return { tier: tier, prefix: segs.slice(0, len - 1).join('-'), blockType: segs[len - 1], number: null };
    }
    if (tier === 'block') {
      return { tier: tier, prefix: segs.slice(0, len - 2).join('-'), blockType: segs[len - 2], number: segs[len - 1] };
    }
    if (tier === 'section') return { tier: tier, segments: segs };
    return null;
  }
};
