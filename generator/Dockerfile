FROM node:18-slim

RUN apt-get update && apt-get install -y python3 python3-pip python3-venv build-essential libpq-dev && \
    ln -sf /usr/bin/python3 /usr/bin/python

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY ml_service/requirements.txt ./ml_service/

RUN pip3 install -r ml_service/requirements.txt --break-system-packages

COPY . .

RUN npx prisma generate

EXPOSE 3001 3002 3005

CMD ["npm", "start"]