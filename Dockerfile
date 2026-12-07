FROM node:24-alpine AS web
WORKDIR /work
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN npm ci --prefix frontend
COPY frontend ./frontend
COPY shared ./shared
RUN npm --prefix frontend run build

FROM maven:3.9-eclipse-temurin-17 AS api
WORKDIR /work
COPY backend/pom.xml ./pom.xml
RUN mvn -B -ntp dependency:go-offline
COPY backend/src ./src
COPY shared/catalog.json shared/library.json shared/study-catalog.json ./src/main/resources/
COPY --from=web /work/frontend/dist ./src/main/resources/static
COPY deploy/Healthcheck.java /health/Healthcheck.java
RUN mvn -B -ntp verify && javac --release 17 -d /health /health/Healthcheck.java

FROM eclipse-temurin:17-jre-alpine AS runtime
WORKDIR /app
RUN addgroup -S chaka && adduser -S chaka -G chaka && mkdir /app/data /app/fixtures && chown chaka:chaka /app/data /app/fixtures
COPY --from=api /work/target/chaka-server.jar ./chaka-server.jar
COPY --from=api /health/Healthcheck.class ./health/Healthcheck.class
ENV CHAKA_HOST=0.0.0.0 PORT=8080
USER chaka
EXPOSE 8080
CMD ["java","-XX:MaxRAMPercentage=60","-jar","/app/chaka-server.jar"]

FROM runtime AS capacity
COPY --from=api /work/target/test-classes/pe/chaka/capacity /app/load/pe/chaka/capacity
ENTRYPOINT ["java","-Dloader.path=/app/load","-Dloader.main=pe.chaka.capacity.CapacitySeed","-cp","/app/chaka-server.jar","org.springframework.boot.loader.launch.PropertiesLauncher"]
CMD []

FROM runtime AS production
