// src/core/rules.js
var MAX_LENGTH = 160;
function coreProblems(address) {
  if (typeof address !== "string") return ["not a string"];
  if (address === "") return ["empty"];
  var problems = [];
  if (/[A-Z]/.test(address)) problems.push("uppercase letters");
  if (/_/.test(address)) problems.push("underscore");
  if (/\s/.test(address)) problems.push("spaces");
  if (/[^A-Za-z0-9_\s-]/.test(address)) problems.push("characters other than a-z, 0-9 and hyphens");
  if (address.charAt(0) === "-") problems.push("starts with a hyphen");
  if (address.length > 1 && address.charAt(address.length - 1) === "-") problems.push("ends with a hyphen");
  if (address.indexOf("--") !== -1) problems.push("two hyphens in a row");
  if (address.length > MAX_LENGTH) problems.push("longer than " + MAX_LENGTH + " characters");
  return problems;
}

// src/core/profiles/nesting.js
function tierFromNesting(context) {
  if (!context || typeof context.depth !== "number") return null;
  if (context.depth === 0) return "section";
  return context.hasAddressedChildren ? "block" : "element";
}

// src/core/profiles/generic.js
var generic = {
  name: "generic",
  classify: function(address, context) {
    return tierFromNesting(context);
  },
  validate: function() {
    return [];
  },
  parse: function(address) {
    return { segments: address.split("-") };
  }
};

// src/core/profiles/app.js
var SURFACES = ["app", "pwa", "mobile", "wp-admin", "wp-frontend", "shopify-admin", "shopify-storefront"];
function split(address) {
  var segs = address.split("-");
  if (segs.length < 2 || !segs[0]) return null;
  var two = segs.length >= 3 ? segs[1] + "-" + segs[2] : null;
  if (two && SURFACES.indexOf(two) !== -1) {
    return { product: segs[0], surface: two, path: segs.slice(3).join("-") };
  }
  if (SURFACES.indexOf(segs[1]) !== -1) {
    return { product: segs[0], surface: segs[1], path: segs.slice(2).join("-") };
  }
  return null;
}
var app = {
  name: "app",
  classify: function(address, context) {
    return split(address) ? tierFromNesting(context) : null;
  },
  validate: function(address) {
    return split(address) ? [] : ["no product and known surface at the start (" + SURFACES.join(", ") + ")"];
  },
  parse: function(address) {
    return split(address);
  }
};

// src/core/profiles/titan.js
var BLOCK_TYPES = {
  card: 1,
  row: 1,
  item: 1,
  tab: 1,
  slide: 1,
  step: 1,
  cell: 1,
  column: 1,
  panel: 1,
  quote: 1,
  entry: 1,
  loop: 1,
  form: 1
};
var ELEMENT_NOUNS = {
  heading: 1,
  text: 1,
  richtext: 1,
  image: 1,
  img: 1,
  cta: 1,
  link: 1,
  button: 1,
  media: 1,
  embed: 1,
  video: 1,
  wrapper: 1,
  list: 1,
  nav: 1,
  product: 1,
  products: 1,
  meta: 1,
  spec: 1,
  item: 1
};
var WRAPPER_BLOCKS = { loop: 1, form: 1 };
function owns(map, key) {
  return Object.prototype.hasOwnProperty.call(map, key);
}
function matchElement(segs, hyphenated) {
  var twoDigit = /^\d{2}$/;
  var numeric = /^\d+$/;
  var roleSegment = /^[a-z0-9]+$/;
  var lastNoun = hyphenated ? segs.length - 5 : segs.length - 4;
  var firstNoun = hyphenated ? 2 : lastNoun;
  for (var i = lastNoun; i >= firstNoun; i--) {
    var role = segs.slice(i + 3);
    if (!owns(ELEMENT_NOUNS, segs[i]) || !twoDigit.test(segs[i + 1]) || !twoDigit.test(segs[i + 2])) continue;
    if (hyphenated) {
      if (role.length < 2 || role.some(function(segment) {
        return !roleSegment.test(segment);
      }) || numeric.test(role[role.length - 1])) continue;
    } else if (role.length !== 1 || numeric.test(role[0])) {
      continue;
    }
    return {
      prefix: segs.slice(0, i).join("-"),
      element: segs[i],
      number: segs[i + 1],
      instance: segs[i + 2],
      role: role.join("-")
    };
  }
  return null;
}
function classifyTitan(ref) {
  if (!ref || typeof ref !== "string") return "unclassified";
  var segs = ref.split("-");
  var len = segs.length;
  if (len < 2) return "unclassified";
  var twoDigit = /^\d{2}$/;
  var numeric = /^\d+$/;
  if (len >= 6 && matchElement(segs, false)) return "element";
  if (len >= 4) {
    var bNN = segs[len - 1];
    var bType = segs[len - 2];
    if (twoDigit.test(bNN) && owns(BLOCK_TYPES, bType)) {
      return "block";
    }
  }
  if (len >= 3 && owns(WRAPPER_BLOCKS, segs[len - 1])) {
    return "block";
  }
  if (len >= 7 && matchElement(segs, true)) return "element";
  if (!numeric.test(segs[len - 1])) {
    return "section";
  }
  return "unclassified";
}
var titan = {
  name: "titan",
  classify: function(address) {
    var tier = classifyTitan(address);
    return tier === "unclassified" ? null : tier;
  },
  validate: function(address) {
    return classifyTitan(address) === "unclassified" ? ["doesn't match the Titan grammar"] : [];
  },
  parse: function(address) {
    var segs = address.split("-");
    var len = segs.length;
    var twoDigit = /^\d{2}$/;
    var tier = classifyTitan(address);
    if (tier === "element") {
      var element = matchElement(segs, false) || matchElement(segs, true);
      return { tier, prefix: element.prefix, element: element.element, number: element.number, instance: element.instance, role: element.role };
    }
    if (tier === "block" && !twoDigit.test(segs[len - 1])) {
      return { tier, prefix: segs.slice(0, len - 1).join("-"), blockType: segs[len - 1], number: null };
    }
    if (tier === "block") {
      return { tier, prefix: segs.slice(0, len - 2).join("-"), blockType: segs[len - 2], number: segs[len - 1] };
    }
    if (tier === "section") return { tier, segments: segs };
    return null;
  }
};

// src/core/profiles/record.js
var RECORD_TYPES = ["job", "enq", "quo", "prp", "ord", "dlv", "fb", "apv", "rq", "set", "inv", "ap"];
var RESERVED_PREFIXES = ["hub", "vulcan", "sync", "print"];
var TENANT = /^(?=[a-z0-9]*[a-z])[a-z0-9]{2,12}$/;
var SEQUENCE = /^[0-9]{1,12}$/;
var CROCKFORD5 = /^[0-9abcdefghjkmnpqrstvwxyz]{5}$/;
function listed(list, key) {
  return list.indexOf(key) !== -1;
}
function daysInMonth(year, month) {
  var leap = year % 4 === 0 && year % 100 !== 0 || year % 400 === 0;
  return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
}
function isYymmdd(value) {
  if (!/^[0-9]{6}$/.test(value)) return false;
  var year = 2e3 + parseInt(value.slice(0, 2), 10);
  var month = parseInt(value.slice(2, 4), 10);
  var day = parseInt(value.slice(4, 6), 10);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}
function splitRecord(address) {
  var segs = address.split("-");
  var len = segs.length;
  if (len < 3) return { problem: "not a record address (<tenant>-<type>-<number>)" };
  var number;
  var typeAt;
  var date = segs[len - 2];
  var tail = segs[len - 1];
  if (len >= 4 && /^[0-9]{6}$/.test(date) && CROCKFORD5.test(tail)) {
    if (!isYymmdd(date)) return { problem: "malformed record number" };
    number = date + "-" + tail;
    typeAt = len - 3;
  } else if (/^[0-9]+$/.test(tail)) {
    if (!SEQUENCE.test(tail)) return { problem: "malformed record number" };
    number = tail;
    typeAt = len - 2;
  } else {
    return { problem: "malformed record number" };
  }
  if (typeAt < 1) return { problem: "not a record address (<tenant>-<type>-<number>)" };
  var type = segs[typeAt];
  if (!listed(RECORD_TYPES, type)) return { problem: "unknown record type" };
  if (listed(RESERVED_PREFIXES, segs[0])) return { problem: "reserved prefix" };
  if (typeAt !== 1 || !TENANT.test(segs[0])) return { problem: "malformed tenant (2 to 12 letters and digits, at least one letter)" };
  return { tenant: segs[0], type, number };
}
var record = {
  name: "record",
  classify: function() {
    return null;
  },
  validate: function(address) {
    var parts = splitRecord(address);
    return parts.problem ? [parts.problem] : [];
  },
  parse: function(address) {
    var parts = splitRecord(address);
    if (parts.problem) return null;
    return { tenant: parts.tenant, type: parts.type, number: parts.number };
  }
};

// src/core/profiles/rule.js
var rule = {
  name: "rule",
  classify: function() {
    return null;
  },
  validate: function(address) {
    return /^sds-[a-z0-9]+(-[a-z0-9]+)*$/.test(address) ? [] : ["not an sds rule id (sds-<id>)"];
  },
  parse: function(address) {
    return { id: address.slice(4) };
  }
};

// src/core/index.js
var DEFAULT_PROFILE = "generic";
var TIERS = ["section", "block", "element"];
var registry = {};
var profiles = [];
function add(profile) {
  registry[profile.name] = profile;
  profiles.push(profile.name);
}
add(generic);
add(app);
add(titan);
add(record);
add(rule);
function hasProfile(name) {
  return Object.prototype.hasOwnProperty.call(registry, name);
}
function profileFor(options) {
  var name = options && options.profile !== void 0 ? options.profile : DEFAULT_PROFILE;
  if (!hasProfile(name)) throw new Error('[stadiaref] unknown profile "' + name + '". Registered: ' + profiles.join(", "));
  return registry[name];
}
function registerProfile(profile) {
  if (!profile || typeof profile !== "object") throw new TypeError("[stadiaref] registerProfile expects an object");
  if (typeof profile.name !== "string" || !profile.name) throw new TypeError("[stadiaref] a profile needs a name");
  if (typeof profile.classify !== "function") throw new TypeError('[stadiaref] profile "' + profile.name + '" needs a classify(address, context) function');
  if (profile.validate !== void 0 && typeof profile.validate !== "function") throw new TypeError('[stadiaref] profile "' + profile.name + '": validate must be a function');
  if (profile.parse !== void 0 && typeof profile.parse !== "function") throw new TypeError('[stadiaref] profile "' + profile.name + '": parse must be a function');
  if (hasProfile(profile.name)) throw new Error('[stadiaref] a profile named "' + profile.name + '" is already registered');
  add({ name: profile.name, classify: profile.classify, validate: profile.validate, parse: profile.parse });
  return profile.name;
}
function validate(address, options) {
  var p = profileFor(options);
  var problems = coreProblems(address);
  if (!problems.length && p.validate) {
    var own = p.validate(address);
    if (own && own.length) problems = problems.concat(own);
  }
  return { valid: problems.length === 0, problems };
}
function classify(address, options) {
  var p = profileFor(options);
  if (!validate(address, options).valid) return "unclassified";
  var tier = p.classify(address, options && options.context);
  return TIERS.indexOf(tier) !== -1 ? tier : "unclassified";
}
function parse(address, options) {
  var p = profileFor(options);
  var parts = null;
  if (validate(address, options).valid) {
    parts = p.parse ? p.parse(address) : { segments: address.split("-") };
  }
  return { address, profile: p.name, parts: parts || null };
}
export {
  DEFAULT_PROFILE,
  MAX_LENGTH,
  RECORD_TYPES,
  RESERVED_PREFIXES,
  SURFACES,
  TIERS,
  classify,
  hasProfile,
  parse,
  profiles,
  registerProfile,
  validate
};
