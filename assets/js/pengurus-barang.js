(() => {
  const forms = [...document.querySelectorAll('[data-proposal]')];
  const pembantu = document.querySelector('[data-proposal="pembantu"]');
  const status = document.querySelector('#usulan-status');

  function updateFormat() {
    const dinkes = pembantu.elements.format.value === 'dinkes';
    const umumFields = pembantu.querySelector('[data-format="umum"]');
    const dinkesFields = pembantu.querySelector('[data-format="dinkes"]');
    umumFields.hidden = umumFields.disabled = dinkes;
    dinkesFields.hidden = !dinkes;
    dinkesFields.querySelectorAll('fieldset').forEach(fieldset => { fieldset.disabled = !dinkes; });
  }

  async function loadSettings() {
    try {
      const settings = await window.PortalApi.request('pengurusBarangSettings');
      status.textContent = settings.acceptingProposals
        ? 'Pilih form sesuai jenis usulan.'
        : 'Pengiriman usulan 2027 belum dibuka.';
      forms.forEach(form => { form.querySelector('button').disabled = settings.acceptingProposals !== true; });
    } catch {
      status.textContent = 'Layanan pengiriman usulan belum dapat diakses.';
    }
  }

  forms.forEach(form => {
    const button = form.querySelector('button');
    const result = form.querySelector('.proposal-result');
    let pendingId;
    form.addEventListener('input', () => { pendingId = undefined; });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled) return;
      const data = Object.fromEntries(new FormData(form));
      pendingId ||= window.crypto.randomUUID();
      const fields = [...form.querySelectorAll('input, select')].filter(field => !field.matches(':disabled'));
      fields.forEach(field => { field.disabled = true; });
      button.disabled = true;
      delete result.dataset.error;
      delete result.dataset.success;
      result.textContent = 'Mengirim usulan…';
      try {
        const response = await window.PortalApi.submitPengurusBarang({
          ...data, jenis:form.dataset.proposal, id:pendingId
        });
        form.reset();
        pendingId = undefined;
        result.dataset.success = '';
        result.textContent = `Usulan diterima. Nomor tanda terima: ${response.receipt}.`;
      } catch (error) {
        result.dataset.error = '';
        result.textContent = error.name === 'AbortError' || error instanceof TypeError
          ? 'Pengiriman belum terkonfirmasi. Coba kirim ulang dengan isian yang sama.'
          : error.message;
      } finally {
        fields.forEach(field => { field.disabled = false; });
        button.disabled = false;
        updateFormat();
      }
    });
  });
  pembantu.elements.format.addEventListener('change', updateFormat);
  updateFormat();
  loadSettings();
})();
