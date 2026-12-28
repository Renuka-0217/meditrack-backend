FROM maven:3.9.6-eclipse-temurin-21 AS build
WORKDIR /app

COPY pom.xml .
RUN printf '%s\n' \
  '<settings><mirrors><mirror>' \
  '<id>aliyun</id><mirrorOf>*</mirrorOf>' \
  '<url>https://maven.aliyun.com/repository/public</url>' \
  '</mirror></mirrors></settings>' > /root/.m2/settings.xml \
  && mvn -B -ntp -U dependency:go-offline -Dmaven.wagon.http.retryHandler.count=5

COPY src ./src
RUN mvn -B -ntp -o clean package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN mkdir -p uploads/reports
COPY --from=build /app/target/*.jar app.jar
EXPOSE 8081
ENTRYPOINT ["java", "-jar", "app.jar"]
