// @ts-check
// مشترك: الضغط على علامة × داخل الخلية يمسحها ويحدّث ما يعتمد عليها.
// وحدة ES منقولة حرفياً من كتلة مستقلة في index.html الأصلي.
    // الضغط على علامة × داخل الخلية يمسحها ويحدّث ما يعتمد عليها
    document.addEventListener('mousedown', e => {
      const el = /** @type {HTMLInputElement} */ (e.target);
      if (!el || el.tagName !== 'INPUT' || el.disabled || el.readOnly) return;
      if (getComputedStyle(el).backgroundImage === 'none') return;
      if (!['', 'text', 'number', 'search', 'tel', 'password', 'date'].includes(el.getAttribute('type') || '')) return;
      if (e.clientX - el.getBoundingClientRect().left > 24) return;
      e.preventDefault();
      el.focus();
      if (!el.value) return;
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }, true);
