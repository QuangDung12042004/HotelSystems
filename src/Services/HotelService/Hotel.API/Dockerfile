FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /src

COPY ["Services/HotelService/Hotel.Domain/Hotel.Domain.csproj", "Services/HotelService/Hotel.Domain/"]
COPY ["Services/HotelService/Hotel.Application/Hotel.Application.csproj", "Services/HotelService/Hotel.Application/"]
COPY ["Services/HotelService/Hotel.Infrastructure/Hotel.Infrastructure.csproj", "Services/HotelService/Hotel.Infrastructure/"]
COPY ["Services/HotelService/Hotel.API/Hotel.API.csproj", "Services/HotelService/Hotel.API/"]

RUN dotnet restore "Services/HotelService/Hotel.API/Hotel.API.csproj"

COPY Services/HotelService/ Services/HotelService/
RUN dotnet publish "Services/HotelService/Hotel.API/Hotel.API.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0 AS final
WORKDIR /app

COPY --from=build /app/publish .

ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
USER app

ENTRYPOINT ["dotnet", "Hotel.API.dll"]
