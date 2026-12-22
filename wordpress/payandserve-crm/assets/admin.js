/* wp-admin > Pay&Serve CRM: picture pickers, colour pickers and the stage table. */
jQuery(function ($) {
  $('[data-psc-color]').wpColorPicker();

  $('[data-psc-media]').each(function () {
    var box = $(this), input = box.find('input[type=hidden]'), preview = box.find('.psc-media-preview'), clear = box.find('[data-psc-clear]');
    var frame;
    box.find('[data-psc-pick]').on('click', function (e) {
      e.preventDefault();
      if (!frame) {
        frame = wp.media({ title: 'Choose a picture', library: { type: 'image' }, multiple: false, button: { text: 'Use this picture' } });
        frame.on('select', function () {
          var a = frame.state().get('selection').first().toJSON();
          var url = (a.sizes && a.sizes.medium ? a.sizes.medium.url : a.url);
          input.val(a.id);
          preview.empty().append($('<img alt="">').attr('src', url));
          clear.prop('hidden', false);
        });
      }
      frame.open();
    });
    clear.on('click', function (e) {
      e.preventDefault();
      input.val('0');
      preview.empty().append($('<span>').text('No picture'));
      clear.prop('hidden', true);
    });
  });

  $('[data-psc-add-stage]').on('click', function () {
    var table = $('[data-psc-stages] tbody');
    var template = table.find('tr.psc-new-row').last();
    var n = table.find('tr').length + 1;
    var row = template.clone();
    row.find('input, select').each(function () {
      this.name = this.name.replace(/stages\[\d+\]/, 'stages[' + n + ']');
      if (this.type === 'checkbox') this.checked = this.name.indexOf('[active]') > -1;
      else if (this.name.indexOf('[order]') > -1) this.value = n * 10;
      else if (this.tagName === 'SELECT') this.value = 'grey';
      else this.value = '';
    });
    table.append(row);
    row.find('input[name$="[label]"]').trigger('focus');
  });
});
