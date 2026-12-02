# syntax=docker/dockerfile:1
FROM eclipse-temurin:27.0.1.1_4-jdk-resolute AS build
ADD --checksum=sha256:8ba13121794243e604dbca50439f6ae649ce602675a167129556fd502947b249 https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.10.2/apache-maven-3.10.2-bin.tar.gz /tmp/maven.tar.gz
RUN mkdir /opt/maven && tar -xzf /tmp/maven.tar.gz -C /opt/maven --strip-components=1
WORKDIR /src
COPY pom.xml ./
COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 /opt/maven/bin/mvn -B -ntp package -DskipTests

FROM eclipse-temurin:27.0.1.1_4-jre-resolute
WORKDIR /app
COPY --from=build /src/target/book-api-1.0.0.jar app.jar
USER 10001:10001
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
