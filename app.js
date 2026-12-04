'use strict';

// Ключи для хранения данных в браузере
// Список и фильтр хранятся в localStorage,
// а незавершённое название книги в sessionStorage.
const LIST_KEY = 'readingList';
const FILTER_KEY = 'readingFilter';
const DRAFT_KEY = 'readingDraft';

// Допустимые значения фильтра:
// all — все книги, unread — к прочтению, read — прочитанные.
const filters = ['all', 'unread', 'read'];

// Получаем необходимые элементы HTML-страницы.
const form = document.querySelector('#book-form');
const input = document.querySelector('#book-title');
const list = document.querySelector('#book-list');
const warning = document.querySelector('#warning');
const error = document.querySelector('#input-error');
const empty = document.querySelector('#empty');
const counter = document.querySelector('#counter');
const filterButtons = document.querySelectorAll('[data-filter]');


// ПРЕДУПРЕЖДЕНИЯ
// Отображение предупреждений при возникновении ошибок
function warn(message) {
  // Делаем блок предупреждений видимым
  warning.hidden = false;

  // Проверяем, не было ли уже выведено такое сообщение,
  // чтобы одинаковые предупреждения не дублировались
  if (!warning.textContent.includes(message)) {
    warning.textContent += (warning.textContent ? ' ' : '') + message;
  }
}


// ПРОВЕРКА ДАННЫХ
// Проверяем структуру списка после получения данных из хранилища
// У каждой книги должны быть уникальный идентификатор,
// непустое название и статус прочтения
function validList(value) {

  // Array.isArray проверяет, является ли значение массивом
  // Метод every проверяет соответствие условиям каждого элемента
  return Array.isArray(value) && value.every(book =>

    // Запись должна быть объектом, но не null и не массивом
    book !== null &&
    typeof book === 'object' &&
    !Array.isArray(book) &&

    // Идентификатор должен быть непустой строкой
    typeof book.id === 'string' &&
    book.id.trim() !== '' &&

    // Название должно быть непустой строкой без лишних пробелов
    typeof book.title === 'string' &&
    book.title.trim() !== '' &&
    book.title === book.title.trim() &&

    // Статус прочтения должен иметь логический тип:
    // true — прочитано, false — к прочтению
    typeof book.read === 'boolean'

  // Set хранит только уникальные значения
  // Если количество уникальных ID совпадает с длиной массива,
  // значит повторяющихся идентификаторов нет
  ) && new Set(value.map(book => book.id)).size === value.length;
}


// ЗАГРУЗКА ДАННЫХ
// Восстановление списка книг из localStorage
function loadBooks() {
  try {
    // getItem получает сохранённое значение по ключу
    const raw = localStorage.getItem(LIST_KEY);

    // Если ключ отсутствует, getItem возвращает null
    // При первом запуске используем пустой массив
    if (raw === null) return [];

    // localStorage хранит данные в виде строк
    // JSON.parse преобразует строку обратно в массив
    const value = JSON.parse(raw);

    // Проверяем не только формат JSON, но и структуру данных
    // Если структура неправильная, самостоятельно вызываем ошибку
    if (!validList(value)) throw new Error('Invalid list');

    return value;

  } catch {
    // При повреждённых данных или недоступности хранилища
    // приложение продолжает работать с пустым массивом
    warn('Не удалось прочитать список. Открыт пустой список.');
    return [];
  }
}


// Восстановление ранее выбранного фильтра
function loadFilter() {
  try {
    const value = localStorage.getItem(FILTER_KEY);

    // includes проверяет наличие значения в массиве filters
    // Если фильтр отсутствует или некорректен,
    // используется режим отображения всех книг
    return filters.includes(value) ? value : 'all';

  } catch {
    warn('Не удалось восстановить фильтр.');
    return 'all';
  }
}


// Основной массив приложения
// При запуске страницы восстанавливаем сохранённые данные
let books = loadBooks();

// Текущий фильтр, определяющий отображение списка
let activeFilter = loadFilter();


// СОХРАНЕНИЕ ДАННЫХ
// Сохраняем полный массив книг после каждого его изменения
function saveBooks() {
  try {
    // JSON.stringify преобразует массив объектов в строку,
    // поскольку localStorage не хранит массивы напрямую
    localStorage.setItem(LIST_KEY, JSON.stringify(books));

  } catch {
    // Если запись в хранилище невозможна,
    // изменения всё равно сохраняются в массиве books
    // и доступны до перезагрузки страницы
    warn('Не удалось сохранить список. Изменения остаются в памяти до закрытия или обновления страницы.');
  }
}


// Сохраняем выбранный фильтр отдельно от массива книг
function saveFilter() {
  try {
    // Фильтр уже является строкой,
    // поэтому использовать JSON.stringify не требуется
    localStorage.setItem(FILTER_KEY, activeFilter);

  } catch {
    warn('Не удалось сохранить фильтр.');
  }
}


// ВОССТАНОВЛЕНИЕ ЧЕРНОВИКА
// sessionStorage сохраняет данные в пределах отдельной вкладки,
// в том числе при обновлении страницы
function restoreDraft() {
  try {
    // Оператор ?? возвращает пустую строку,
    // если сохранённое значение равно null или undefined
    input.value = sessionStorage.getItem(DRAFT_KEY) ?? '';

  } catch {
    warn('Не удалось восстановить черновик.');
  }
}


// СОЗДАНИЕ ИДЕНТИФИКАТОРА
// Генерация уникального идентификатора для новой книги
// Идентификатор позволяет изменять и удалять конкретную запись,
// даже если в списке есть книги с одинаковыми названиями
function createId() {
  let id;

  do {
    // randomUUID создаёт случайный уникальный идентификатор
    // Если этот метод недоступен, используем текущее время
    // в миллисекундах и случайное значение
    id = globalThis.crypto?.randomUUID?.() ??
      `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  // Метод some проверяет, существует ли книга с таким ID
  // При совпадении идентификатор создаётся повторно
  } while (books.some(book => book.id === id));

  return id;
}


// ОТОБРАЖЕНИЕ СПИСКА
// Функция обновляет содержимое страницы на основе массива books
// Вызывается после добавления, удаления, изменения статуса
// или переключения фильтра
function render() {

  // Удаляем ранее созданные элементы списка,
  // чтобы при повторной отрисовке записи не дублировались
  list.replaceChildren();

  // Метод filter создаёт новый массив с подходящими записями
  // Исходный массив books при фильтрации не изменяется
  const visible = books.filter(book =>
    activeFilter === 'all' ||
    (activeFilter === 'read' ? book.read : !book.read)
  );

  // Обновляем оформление кнопок фильтра
  filterButtons.forEach(button => {

    // dataset.filter получает значение атрибута data-filter
    // соответствующей кнопки из HTML
    const active = button.dataset.filter === activeFilter;

    // Добавляем класс active выбранной кнопке
    // и удаляем его у остальных кнопок
    button.classList.toggle('active', active);

    // aria-pressed сообщает вспомогательным технологиям,
    // какая кнопка находится в активном состоянии
    button.setAttribute('aria-pressed', String(active));
  });

  // Отображаем общее количество книг и количество прочитанных
  // Счётчик рассчитывается по полному массиву,
  // независимо от выбранного фильтра
  counter.textContent = `Всего: ${books.length} · Прочитано: ${
    books.filter(book => book.read).length
  }`;

  // Скрываем сообщение о пустом списке, если есть видимые записи
  empty.hidden = visible.length > 0;

  // Для каждого фильтра предусмотрено своё сообщение
  empty.textContent = {
    all: 'Список пока пуст. Добавьте первую книгу.',
    unread: 'Нет книг к прочтению.',
    read: 'Пока нет прочитанных книг.'
  }[activeFilter];


  // Создаём HTML-элементы для каждой книги,
  // соответствующей текущему фильтру
  for (const book of visible) {

    // Основной элемент записи
    const item = document.createElement('li');
    item.className = 'book';

    // Класс is-read используется для оформления прочитанных книг
    item.classList.toggle('is-read', book.read);

    // Контейнер для названия и статуса книги
    const info = document.createElement('div');
    info.className = 'book-info';

    // Название книги
    const title = document.createElement('span');
    title.className = 'book-title';

    // Используем textContent вместо innerHTML,
    // чтобы пользовательский ввод отображался как обычный текст,
    // а не интерпретировался браузером как HTML-код
    title.textContent = book.title;

    // Отображение текущего статуса книги
    const status = document.createElement('span');
    status.className = 'book-status';
    status.textContent = book.read ? 'Прочитано' : 'К прочтению';

    // Помещаем название и статус в общий контейнер.
    info.append(title, status);


    // ИЗМЕНЕНИЕ СТАТУСА 
    // Создаём кнопку переключения статуса
    const toggle = document.createElement('button');
    toggle.type = 'button';

    // Название кнопки соответствует действию,
    // которое будет выполнено при нажатии
    toggle.textContent = book.read ? 'К прочтению' : 'Прочитано';

    toggle.addEventListener('click', () => {

      // Оператор ! меняет логическое значение на противоположное:
      // true становится false, а false становится true
      book.read = !book.read;

      // Сохраняем изменённый массив и обновляем интерфейс
      saveBooks();
      render();
    });


    // УДАЛЕНИЕ ЗАПИСИ
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'delete';
    remove.textContent = 'Удалить';

    remove.addEventListener('click', () => {

      // Создаём массив без записи с выбранным идентификатором
      // Все остальные книги остаются в списке
      books = books.filter(entry => entry.id !== book.id);

      saveBooks();
      render();
    });

    // Добавляем информацию о книге и кнопки в элемент списка
    item.append(info, toggle, remove);

    // Помещаем готовый элемент на страницу
    list.append(item);
  }
}


// ДОБАВЛЕНИЕ КНИГИ
// Обрабатываем отправку формы добавления новой записи
form.addEventListener('submit', event => {

  // Отменяем стандартное поведение формы,
  // чтобы страница не перезагружалась при отправке
  event.preventDefault();

  // trim удаляет пробелы в начале и конце строки
  const title = input.value.trim();

  // Не добавляем пустые названия и строки,
  // состоящие только из пробелов
  if (!title) {
    error.textContent = 'Введите название книги.';

    // Возвращаем курсор в поле ввода
    input.focus();

    // Прерываем выполнение обработчика
    return;
  }

  // Метод push добавляет новый объект в массив
  // Каждая новая книга получает уникальный ID,
  // название и начальный статус read: false
  books.push({
    id: createId(),
    title,
    read: false
  });

  // Сохраняем обновлённый список в localStorage
  saveBooks();

  // Очищаем поле ввода и сообщение об ошибке
  input.value = '';
  error.textContent = '';

  try {
    // После успешного добавления книги черновик больше не нужен
    // removeItem полностью удаляет ключ из sessionStorage
    sessionStorage.removeItem(DRAFT_KEY);

  } catch {
    warn('Не удалось удалить сохранённый черновик.');
  }

  // Обновляем список на странице
  render();

  // Возвращаем фокус в поле для добавления следующей книги
  input.focus();
});


// СОХРАНЕНИЕ ЧЕРНОВИКА

// Событие input срабатывает при каждом изменении содержимого поля
input.addEventListener('input', () => {

  // При начале нового ввода убираем сообщение об ошибке
  error.textContent = '';

  try {
    // Если поле полностью очищено, удаляем ключ черновика
    if (input.value === '') {
      sessionStorage.removeItem(DRAFT_KEY);
    } else {

      // Сохраняем текущее содержимое поля в sessionStorage
      // Черновик восстановится после обновления этой вкладки
      sessionStorage.setItem(DRAFT_KEY, input.value);
    }

  } catch {
    warn('Не удалось сохранить черновик.');
  }
});


// ПЕРЕКЛЮЧЕНИЕ ФИЛЬТРОВ
// Назначаем обработчик на каждую кнопку фильтра
filterButtons.forEach(button =>
  button.addEventListener('click', () => {

    // Получаем значение фильтра из атрибута data-filter
    activeFilter = button.dataset.filter;

    // Сохраняем выбранный режим в localStorage,
    // чтобы он восстановился после обновления страницы
    saveFilter();

    // Обновляем отображение, не изменяя основной массив книг
    render();
  })
);


// ЗАПУСК ПРИЛОЖЕНИЯ

// Восстанавливаем незавершённый ввод
restoreDraft();

// Сохраняем текущее значение фильтра,
// в том числе значение по умолчанию при первом запуске
saveFilter();

// Первичная отрисовка списка на основе восстановленных данных
render();