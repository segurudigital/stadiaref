# StadiaRef 3.5.0

**Two new address profiles in `stadiaref/core`.**

## What's new

- **Record addresses** follow `<tenant>-<type>-<number>`, such as `demo-job-1042`. Pass `{ profile: 'record' }` to `validate` or `parse`.
- **SDS rule IDs** follow `sds-<id>`, such as `sds-g-04`. Pass `{ profile: 'rule' }` to the same functions.

## Upgrading

There are no breaking changes. Update the package (`npm install --save-dev stadiaref@3.5.0`) or the WordPress plugin as usual.

The full list of changes is in the [changelog](https://github.com/segurudigital/stadiaref/blob/main/CHANGELOG.md).

## Assets

- `stadiaref.min.js`: the script-tag build
- `stadiaref-wp-v3.5.0.zip`: the WordPress plugin
- `seguru-debug-toolbar-wp-v2.5.1.zip`: the last Seguru Debug Toolbar release, for sites still on 2.x
