// The built-in event script every page loads: `beautifact.on` plus one delegated document listener per event.

const WARNING_START = 'beautifact: no handler named ';

/**
 * The inline script tag for `events`, the event names the theme's templates attach.
 * The template parser accepts only letters, digits, and `-` in a name, so no name can close the element.
 * The build passes the names in, because a browser lowercases attribute names and event names keep their case.
 */
export function eventScriptTag(events: readonly string[]): string {
  return `<script>
(function () {
  var handlers = Object.create(null);
  window.beautifact = { on: function (added) { Object.assign(handlers, added); } };
  ${JSON.stringify(events)}.forEach(function (type) {
    var attribute = ('data-on-' + type).toLowerCase();
    document.addEventListener(type, function (event) {
      var element = event.target;
      while (element && !(element.nodeType === 1 && element.hasAttribute(attribute))) element = element.parentNode;
      if (!element) return;
      var name = element.getAttribute(attribute);
      if (typeof handlers[name] === 'function') handlers[name](event, element);
      else console.warn('${WARNING_START}"' + name + '"');
    }, true);
  });
})();
</script>`;
}
