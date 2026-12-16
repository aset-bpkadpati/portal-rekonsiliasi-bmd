(() => {
  const form = document.querySelector('[data-proposal]');
  const isPembantu = form.dataset.proposal === 'pembantu';
  const status = document.querySelector('#usulan-status');
  const {pengguna, unitPerInduk, dinasKesehatan} = window.PengurusBarangOpd;
  const {induk, opd:unit} = form.elements;

  function searchableSelect(select) {
    const picker = select.closest('.proposal-picker');
    const search = picker.querySelector('[data-search-opd]');
    const message = picker.querySelector('[data-search-status]');
    const defaultPrompt = select.options[0].text;
    let prompt = defaultPrompt;
    let options = [];

    function render() {
      const selected = select.value;
      const keyword = search.value.trim().toLowerCase();
      const words = keyword.split(/\s+/);
      const matches = keyword
        ? options.filter(name => words.every(word => name.toLowerCase().includes(word)))
        : options;
      const placeholder = keyword && !matches.length ? 'Tidak ada hasil' : prompt;
      select.replaceChildren(new Option(placeholder, ''), ...matches.map(name => new Option(name, name)));
      select.value = matches.includes(selected) ? selected : '';
      if (keyword && matches.length) select.size = Math.min(matches.length + 1, 6);
      else select.removeAttribute('size');
      message.hidden = !keyword;
      message.textContent = matches.length ? `${matches.length} pilihan ditemukan.` : 'Tidak ada pilihan yang cocok.';
      if (select.value !== selected) select.dispatchEvent(new Event('change', {bubbles:true}));
    }

    search.addEventListener('input', render);
    search.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      if (select.options.length > 1) select.focus();
    });
    return (names, label = defaultPrompt) => {
      options = names;
      prompt = label;
      search.value = '';
      select.value = '';
      search.disabled = select.disabled = !names.length;
      render();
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

  const button = form.querySelector('button');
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
