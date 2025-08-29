document.addEventListener('DOMContentLoaded', async () => {
    // Запрос CSRF-токена
    let csrfToken = '';
    try {
        const response = await fetch('/get-csrf-token', {
            method: 'GET',
            headers: { 'Accept': 'application/json' }
        });
        const data = await response.json();
        csrfToken = data.csrf_token || '';
    } catch (error) {
        console.error('Ошибка получения CSRF-токена:', error);
    }

    // Создание формы динамически
    const overlay = document.createElement('div');
    overlay.id = 'callback-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-hidden', 'true');

    const form = document.createElement('form');
    form.id = 'callback-modal';
    form.method = 'POST';
    form.setAttribute('role', 'dialog');
    form.setAttribute('aria-labelledby', 'callback-title');

    form.innerHTML = `
        <h2 id="callback-title">Заказ бесплатного звонка</h2>
        <button type="button" class="callback-close" aria-label="Закрыть">×</button>
        <input type="hidden" name="action" value="callme">
        <input type="hidden" name="csrf_token" value="${csrfToken}">
        <input type="text" name="honeypot" style="display:none" aria-hidden="true">
        <div>
            <label for="name">Имя</label>
            <input type="text" id="name" name="name" placeholder="Укажите ваше имя" required>
        </div>
        <div class="phone-container">
            <label for="tel">Телефон</label>
            <input type="tel" id="tel" name="tel" placeholder="Укажите ваш телефон" required>
            <div class="phone-error" style="display:none">Введите номер вашего телефона (+7 (XXX) XXX-XX-XX)</div>
        </div>
        <div>
            <label for="descr">Комментарий</label>
            <textarea id="descr" name="descr" placeholder="Ваши комментарии, удобное время для звонка, примечания"></textarea>
        </div>
        <div class="consent-container">
            <input type="checkbox" id="consent" name="consent">
            <label for="consent" class="callback-consent">Я даю свое Согласие на обработку моих персональных данных, в соответствии с <a href="/privacy" target="_blank">Политикой конфиденциальности</a>.</label>
        </div>
        <button type="submit" disabled>Отправить заявку</button>
        <div class="callback-success" style="display:none">Сообщение отправлено. Мы скоро с вами свяжемся.</div>
        <div class="callback-fail" style="display:none">Сообщение не отправлено</div>
        <div class="callback-progress" style="display:none"></div>
    `;

    overlay.appendChild(form);
    document.body.appendChild(overlay);

    // Элементы DOM
    const closeButton = form.querySelector('.callback-close');
    const triggers = document.querySelectorAll('.callback');
    const success = form.querySelector('.callback-success');
    const fail = form.querySelector('.callback-fail');
    const progress = form.querySelector('.callback-progress');
    const telInput = form.querySelector('#tel');
    const phoneError = form.querySelector('.phone-error');
    const consentInput = form.querySelector('#consent');
    const submitButton = form.querySelector('button[type="submit"]');

    // Маска для телефона
    const applyPhoneMask = (input) => {
        let isMaskActive = false;

        input.addEventListener('focus', () => {
            if (!input.value) {
                input.value = '+7 ';
                isMaskActive = true;
            }
        });

        input.addEventListener('input', (e) => {
            if (!isMaskActive) return;

            let value = e.target.value.replace(/\D/g, '');
            if (!value.startsWith('7')) value = '7' + value;
            value = value.slice(0, 11);

            let formatted = '+7';
            if (value.length > 1) {
                formatted += ' (' + value.slice(1, 4);
                if (value.length > 4) {
                    formatted += ') ' + value.slice(4, 7);
                    if (value.length > 7) {
                        formatted += '-' + value.slice(7, 9);
                        if (value.length > 9) {
                            formatted += '-' + value.slice(9, 11);
                        }
                    }
                }
            }
            e.target.value = formatted;
        });

        input.addEventListener('blur', () => {
            if (input.value === '+7 ' || input.value.length < 17) {
                phoneError.style.display = 'block';
                setTimeout(() => {
                    phoneError.style.display = 'none';
                }, 3000);
                input.value = '';
                isMaskActive = false;
            } else {
                phoneError.style.display = 'none';
            }
        });
    };

    applyPhoneMask(telInput);

    // Управление состоянием кнопки
    consentInput.addEventListener('change', () => {
        submitButton.disabled = !consentInput.checked;
    });

    const showModal = () => {
        overlay.style.display = 'block';
        form.style.display = 'block';
        form.setAttribute('aria-hidden', 'false');
        form.reset();
        telInput.value = '';
        submitButton.disabled = true;
        success.style.display = 'none';
        fail.style.display = 'none';
        progress.style.display = 'none';
        phoneError.style.display = 'none';
        form.querySelectorAll('div:not(.callback-success):not(.callback-fail):not(.callback-progress):not(.phone-error)').forEach(el => el.style.display = 'block');
        form.querySelector('button[type="submit"]').style.display = 'block';
        form.querySelector('input[name="name"]').focus();
    };

    const hideModal = () => {
        overlay.style.display = 'none';
        form.style.display = 'none';
        form.setAttribute('aria-hidden', 'true');
        form.reset();
        telInput.value = '';
        submitButton.disabled = true;
        success.style.display = 'none';
        fail.style.display = 'none';
        progress.style.display = 'none';
        phoneError.style.display = 'none';
        form.querySelectorAll('div:not(.callback-success):not(.callback-fail):not(.callback-progress):not(.phone-error)').forEach(el => el.style.display = 'block');
        form.querySelector('button[type="submit"]').style.display = 'block';
    };

    triggers.forEach(trigger => {
        trigger.addEventListener('click', (e) => {
            e.preventDefault();
            showModal();
        });
    });

    closeButton.addEventListener('click', hideModal);
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) hideModal();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && form.style.display === 'block') hideModal();
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Проверка телефона
        if (telInput.value.length < 17) {
            phoneError.style.display = 'block';
            setTimeout(() => {
                phoneError.style.display = 'none';
            }, 3000);
            return;
        }

        progress.style.display = 'block';
        form.querySelectorAll('div:not(.callback-success):not(.callback-fail):not(.callback-progress):not(.phone-error)').forEach(el => el.style.display = 'none');
        form.querySelector('button[type="submit"]').style.display = 'none';

        try {
            const response = await fetch('/submit-callback', {
                method: 'POST',
                body: new FormData(form),
                headers: { 'Accept': 'application/json' }
            });

            progress.style.display = 'none';
            if (response.ok && response.status === 200) {
                success.style.display = 'block';
            } else {
                let errorMessage = 'Сообщение не отправлено. ';
                let solution = 'Попробуйте снова.';
                if (response.status === 403) {
                    errorMessage += 'Ошибка пользователя.';
                    solution = 'Перезагрузите страницу и попробуйте снова.';
                } else if (response.status === 429) {
                    errorMessage += 'Слишком много запросов.';
                    solution = 'Подождите минуту и попробуйте снова.';
                } else if (response.status === 500) {
                    errorMessage += 'Ошибка сервера при отправке письма.';
                    solution = 'Свяжитесь с администратором сайта.';
                }
                fail.textContent = `${errorMessage} ${solution}`;
                fail.style.display = 'block';
            }
        } catch (error) {
            progress.style.display = 'none';
            fail.textContent = 'Сообщение не отправлено. Ошибка сети. Проверьте подключение к интернету.';
            fail.style.display = 'block';
            console.error('Ошибка отправки формы:', error);
        }

        setTimeout(hideModal, 5000);
    });
});