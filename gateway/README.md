# Шлюз SCStudio

Шлюз добавляет собственный выход Shadowsocks к списку выданных устройству конфигураций. Каждое устройство получает отдельный пароль, порт и URL. Сторонние маршруты используются напрямую. Автоматического импорта URL и доступа к данным личного кабинета нет. Оператор вручную добавляет только разрешённые для этого устройства профили. Импортированные учётные данные хранятся на сервере в открытом виде. URL подписки секретный.

## Установка на выделенном VPS

Проверено на Ubuntu 26.04 x86-64 с Caddy, Python 3 и Xray 26.12.22. Для своего узла измените HOST в manage.py, домен в Caddyfile и собственный IP в правиле блокировки. Установите проверенный бинарный файл Xray как /usr/local/bin/sc-xray. Настройте DNS и разрешите 80 и 443 для Caddy. Каждый профиль занимает один порт TCP и UDP начиная с 24431 до 24530. Выделяйте только свободные порты. Не заменяйте действующие виртуальные хосты. Добавьте блок Caddyfile, проверьте через caddy validate и перезагрузите Caddy. Каталоги должны быть на одной файловой системе.

    install -d -m 700 /opt/sc-gateway
    install -d -g caddy -m 750 /var/lib/sc-feeds
    install -m 600 manage.py /opt/sc-gateway/
    install -m 644 sc-device@.service /etc/systemd/system/
    systemctl daemon-reload
    cd /opt/sc-gateway
    python3 manage.py create phone
    systemctl is-active sc-device@phone
    python3 manage.py create laptop
    systemctl is-active sc-device@laptop

Скопируйте соответствующую HTTPS-ссылку в Happ через «+» и импорт из буфера обмена. Для выхода через этот шлюз выберите SCStudio · VPS 1. Записи импортируются как URI или Base64. JSON Xray и зашифрованные подписки не поддерживаются. Следующие команды заменяют список, показывают ссылку и отзывают профиль соответственно.

    python3 manage.py import phone < approved-phone.txt
    python3 manage.py show phone
    python3 manage.py delete phone

Удаление ссылки не отзывает ранее скачанные сторонние ключи. Их отзывает выдавший оператор. Ограничения systemd IPAddressDeny требуют поддержки cgroup BPF. Перед предоставлением доступа третьим лицам проверьте изоляцию и учёт трафика. Службы Xray могут записывать метаданные в журнал. Проверьте условия обработки данных. Для локальной проверки форматов выполните python3 -B -m unittest из каталога gateway.

