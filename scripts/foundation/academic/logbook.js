export function calendar(element, templates, compose, today) {
  const form = element.querySelector("form");
  const { styleId, date, span } = form.elements;
  date.value = today();
  const status = element.querySelector("output");
  const describe = () => {
    const option = styleId.selectedOptions[0];
    const content = compose(templates[styleId.value], date.value, span.value);
    const dates = Array.from(
      content.matchAll(/^# \*(\d{4}-\d\d-\d\d　周.)/gm),
      (m) => m[1],
    );
    const range =
      dates.length === 1 ? dates[0] : dates[0] + " 至 " + dates.at(-1);
    status.textContent = range + "　·　" + dates.length + " 页";
    return {
      content,
      name: option.textContent + " " + dates[0].slice(0, 10) + ".md",
    };
  };
  form.addEventListener("input", () => {
    if (date.validity.valid) describe();
    else status.textContent = "请选择日期";
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const { content, name } = describe();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([content], { type: "text/markdown;charset=utf-8" }),
    );
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
  describe();
  element.hidden = false;
}
