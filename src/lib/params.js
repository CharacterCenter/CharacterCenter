import schema from '../../shared/categories.json';

export const CATS = schema.categories;
export const ORDER = schema.order;
export const TYPE_TEXT = { person: '真人', cg: 'CG' };

export function isMinorAge(age) {
  const c = CATS.age;
  const opt = c && c.options && c.options.find((o) => o.value === age);
  return !!(opt && opt.minor);
}

function rawValue(project, key) {
  const v = project[key];
  return v && typeof v === 'object' ? v.项 : v;
}

function valueMatches(project, dep) {
  if (!dep) return true;
  if (Array.isArray(dep)) return dep.some((d) => rawValue(project, d.key) === d.value);
  return rawValue(project, dep.key) === dep.value;
}

export function isVisible(project, key) {
  const c = CATS[key];
  if (!c) return true;
  if (c.hideWhen && valueMatches(project, c.hideWhen)) return false;
  if (c.alsoShowWhen && valueMatches(project, c.alsoShowWhen)) return true;
  if (!c.dependsOn) return true;
  return valueMatches(project, c.dependsOn);
}

export function visibleKeys(project) {
  return ORDER.filter((k) => isVisible(project, k));
}

export function noneLabel(key) {
  const c = CATS[key];
  return (c && c.noneLabel) || '无';
}

export function fieldTitle(key) {
  const c = CATS[key];
  return (c && c.zh) || key;
}

export function imageValue(project, key) {
  const v = project[key];
  if (v && typeof v === 'object') return { 类型: v.类型 || '无', 项: v.项 || '', 微调: v.微调 || '' };
  return { 类型: '无', 项: '', 微调: '' };
}

export function modeValue(project, key) {
  const v = project[key];
  const cur = v && typeof v === 'object' ? v.项 : v;
  const c = CATS[key];
  return cur || (c && c.options && c.options[0].value) || '';
}

/** 预设列表（从 store.presets 里取） */
export function presetList(presets, type, key) {
  const t = presets[type === 'cg' ? 'cg' : 'person'];
  return (t && t.categories && t.categories[key]) || [];
}

export function findPreset(presets, type, key, id) {
  return presetList(presets, type, key).find((p) => String(p.id) === String(id)) || null;
}

export function baseName(p) {
  if (!p) return '';
  const parts = String(p).split(/[\\/]/);
  return parts[parts.length - 1];
}

/** 必填参数（如年龄）是否尚未选择 */
export function isMissing(project, key) {
  const c = CATS[key];
  if (!c || !c.required) return false;
  const v = project[key];
  if (c.kind === 'image') return !(v && v.类型 && v.类型 !== '无' && v.项);
  if (c.kind === 'mode') return !(v && typeof v === 'object' ? v.项 : v);
  return !String(v == null ? '' : v).trim();
}

/** 参数当前值的展示文字 */
export function valueText(project, presets, key, poses) {
  const c = CATS[key];
  if (!c) return '';
  if (c.kind === 'image') {
    const v = imageValue(project, key);
    if (v.类型 === '预设') {
      const p = findPreset(presets, project.角色类型, key, v.项);
      return p ? p.name : '预设已丢失';
    }
    if (v.类型 === '上传') return baseName(v.项) || '未选择';
    if (v.类型 === '动作库') {
      const p = Array.isArray(poses) ? poses.find((x) => String(x.id) === String(v.项)) : null;
      return p ? p.name : '动作已丢失';
    }
    return c.noneLabel || '无';
  }
  if (c.kind === 'mode') return modeValue(project, key);
  if (c.kind === 'range') {
    const n = project[key];
    return `${n === undefined || n === null || n === '' ? c.default ?? c.min : n}${c.unit ? ' ' + c.unit : ''}`;
  }
  const v = project[key];
  if (!v && c.required) return c.placeholder || '请选择';
  return v || '';
}

export function valueSource(project, key) {
  const c = CATS[key];
  if (c && c.kind === 'image') {
    const v = imageValue(project, key);
    if (v.类型 === '预设') return '预设';
    if (v.类型 === '上传') return '上传';
    if (v.类型 === '动作库') return '动作库';
    return '';
  }
  return '';
}
