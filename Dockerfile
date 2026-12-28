FROM maven:3.9.6-eclipse-temurin-21 AS build
WORKDIR /app

COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 \
    for i in 1 2 3 4 5; do \
      mvn -B -ntp dependency:go-offline -Dmaven.wagon.http.retryHandler.count=5 && break || sleep $((i * 5)); \
    done

COPY src ./src
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -ntp -o clean package -DskipTests || mvn -B -ntp clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN mkdir -p uploads/reports
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
