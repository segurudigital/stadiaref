// rule: an SDS rule id, sds-<id>, such as sds-g-04. Lower case. The id is
// one or more segments. A rule id is never reused; a retired rule keeps its
// id. That is a property of the catalogue, not of one address, so validate()
// does not check it. A rule id is not a data-ref and has no page tier.
export const rule = {
  name: 'rule',
  classify: function () {
    return null;
  },
  validate: function (address) {
    return /^sds-[a-z0-9]+(-[a-z0-9]+)*$/.test(address) ? [] : ['not an sds rule id (sds-<id>)'];
  },
  parse: function (address) {
    return { id: address.slice(4) };
  }
};
