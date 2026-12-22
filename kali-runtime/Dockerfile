FROM kalilinux/kali-rolling

ENV DEBIAN_FRONTEND=noninteractive
ENV TERMINAL_PORT=7681

RUN apt-get update \
    && apt-get install -y --no-install-recommends \
       ca-certificates \
       curl \
       ttyd \
       jadx \
       apktool \
       file \
       unzip \
       zip \
    && useradd --create-home --shell /bin/bash smartpdf \
    && apt-get clean \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /home/smartpdf

COPY start-terminal.sh /usr/local/bin/start-terminal.sh

RUN chmod 755 /usr/local/bin/start-terminal.sh \
    && chown -R smartpdf:smartpdf /home/smartpdf

USER smartpdf

CMD ["/usr/local/bin/start-terminal.sh"]
