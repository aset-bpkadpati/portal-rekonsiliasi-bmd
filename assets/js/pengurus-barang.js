(() => {
  const form = document.querySelector('[data-proposal]');
  const isPembantu = form.dataset.proposal === 'pembantu';
  const status = document.querySelector('#usulan-status');
  const {pengguna, unitPerInduk, dinasKesehatan} = window.PengurusBarangOpd;
  const {induk, opd:unit} = form.elements;

  function searchableSelect(select) {
    const picker = select.closest('.proposal-picker');
    const search = picker.querySelector('[data-search-opd]');
    const list = picker.querySelector('[role="listbox"]');
    const message = picker.querySelector('[data-search-status]');
    const defaultPrompt = search.placeholder;
    let options = [];
    let highlighted = -1;

    function setValue(value) {
      const changed = select.value !== value;
      select.value = value;
      search.setCustomValidity(!value && search.value.trim() ? 'Pilih salah satu pilihan dari daftar.' : '');
      if (changed) select.dispatchEvent(new Event('change', {bubbles:true}));
    }

    function close() {
      list.hidden = true;
      search.setAttribute('aria-expanded', 'false');
      search.removeAttribute('aria-activedescendant');
      message.textContent = '';
    }

    function render(keyword) {
      const words = keyword.trim().toLowerCase().split(/\s+/);
      const matches = options.filter(name => words.every(word => name.toLowerCase().includes(word)));
      list.replaceChildren(...matches.map((name, index) => {
        const item = document.createElement('li');
        item.id = `${list.id}-${index}`;
        item.setAttribute('role', 'option');
        item.setAttribute('aria-selected', String(name === select.value));
        item.textContent = name;
        return item;
      }));
      highlighted = -1;
      search.removeAttribute('aria-activedescendant');
      list.hidden = !matches.length;
      search.setAttribute('aria-expanded', String(!list.hidden));
      message.classList.toggle('proposal-sr-only', Boolean(matches.length));
      message.textContent = matches.length ? `${matches.length} pilihan ditemukan.` : 'Tidak ada pilihan yang cocok.';
    }

    function choose(item) {
      search.value = item.textContent;
      setValue(search.value);
      close();
    }

    search.addEventListener('focus', () => {
      render(select.value ? '' : search.value);
      if (select.value) search.select();
    });
    search.addEventListener('click', () => {
      if (list.hidden) render(select.value ? '' : search.value);
    });
    search.addEventListener('input', () => {
      setValue('');
      render(search.value);
    });
    search.addEventListener('blur', close);
    list.addEventListener('mousedown', event => event.preventDefault());
    list.addEventListener('click', event => {
      const item = event.target.closest('[role="option"]');
      if (item) choose(item);
    });
    search.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        close();
      } else if (event.key === 'Enter' && !list.hidden) {
        event.preventDefault();
        choose(list.children[Math.max(0, highlighted)]);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        if (list.hidden) render(select.value ? '' : search.value);
        const items = list.children;
        if (!items.length) return;
        items[highlighted]?.classList.remove('is-highlighted');
        const next = event.key === 'ArrowDown' ? highlighted + 1 : highlighted - 1;
        highlighted = next < 0 ? items.length - 1 : next % items.length;
        const item = items[highlighted];
        item.classList.add('is-highlighted');
        search.setAttribute('aria-activedescendant', item.id);
        item.scrollIntoView({block:'nearest'});
      }
    });
    return (names, label = defaultPrompt) => {
      options = names;
      search.placeholder = label;
      search.value = '';
      search.setCustomValidity('');
      select.replaceChildren(new Option('', ''), ...options.map(name => new Option(name, name)));
      search.disabled = select.disabled = !names.length;
      close();
    };
  }

  const setUnitOptions = searchableSelect(unit);
  const setParentOptions = isPembantu ? searchableSelect(induk) : undefined;

  function updateUnitOptions() {
    const units = unitPerInduk[induk.value] || [];
    const prompt = units.length ? 'Pilih unit kerja' : 'Pilih perangkat daerah induk dahulu';
    setUnitOptions(units, prompt);

    const dinkes = induk.value === dinasKesehatan;
    const umumFields = form.querySelector('[data-format="umum"]');
    const dinkesFields = form.querySelector('[data-format="dinkes"]');
    umumFields.hidden = umumFields.disabled = dinkes;
    dinkesFields.hidden = !dinkes;
    dinkesFields.querySelectorAll('fieldset').forEach(fieldset => { fieldset.disabled = !dinkes; });
  }

  async function loadSettings() {
    try {
      const settings = await window.PortalApi.request('pengurusBarangSettings');
      status.textContent = settings.acceptingProposals
        ? ''
        : 'Pengiriman usulan 2027 belum dibuka.';
      button.disabled = settings.acceptingProposals !== true;
    } catch {
      status.textContent = 'Layanan pengiriman usulan belum dapat diakses.';
    }
  }

  const button = form.querySelector('button[type="submit"]');
  const result = form.querySelector('.proposal-result');
  let pendingId;
  form.addEventListener('input', event => {
    if (!event.target.matches('[data-search-opd]')) pendingId = undefined;
  });
  form.addEventListener('change', event => {
    if (event.target.matches('select')) pendingId = undefined;
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (button.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    if (isPembantu) data.format = data.induk === dinasKesehatan ? 'dinkes' : 'umum';
    pendingId ||= window.crypto.randomUUID();
    const fields = [...form.querySelectorAll('input, select')].filter(field => !field.matches(':disabled'));
    fields.forEach(field => { field.disabled = true; });
    button.disabled = true;
    delete result.dataset.error;
    delete result.dataset.success;
    result.textContent = 'Mengirim usulan…';
    let sent = false;
    try {
      const response = await window.PortalApi.submitPengurusBarang({
        ...data, jenis:form.dataset.proposal, id:pendingId
      });
      sent = true;
      result.dataset.success = '';
      result.textContent = `Usulan diterima. Nomor tanda terima: ${response.receipt}.`;
    } catch (error) {
      result.dataset.error = '';
      result.textContent = error.name === 'AbortError' || error instanceof TypeError
        ? 'Pengiriman belum terkonfirmasi. Coba kirim ulang dengan isian yang sama.'
        : error.message;
    } finally {
      fields.forEach(field => { field.disabled = false; });
      if (sent) {
        form.reset();
        populatePickers();
        pendingId = undefined;
      }
      button.disabled = false;
    }
  });
  function populatePickers() {
    if (isPembantu) {
      setParentOptions(Object.keys(unitPerInduk));
      updateUnitOptions();
    } else {
      setUnitOptions(pengguna);
    }
  }
  if (isPembantu) induk.addEventListener('change', updateUnitOptions);
  populatePickers();
  loadSettings();
})();
