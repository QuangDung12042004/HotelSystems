using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hotel.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class AddBookingHoldAndNoShowFields : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<DateTime>(
                name: "CheckInDeadlineUtc",
                table: "Bookings",
                type: "datetime2",
                nullable: false,
                defaultValue: new DateTime(1, 1, 1, 0, 0, 0, 0, DateTimeKind.Unspecified));

            migrationBuilder.AddColumn<int>(
                name: "HoldExtensionMinutes",
                table: "Bookings",
                type: "int",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "HoldNote",
                table: "Bookings",
                type: "nvarchar(250)",
                maxLength: 250,
                nullable: true);

            migrationBuilder.Sql("""
                UPDATE dbo.Bookings
                SET CheckInDeadlineUtc = DATEADD(HOUR, 3,
                    CASE
                        WHEN DATEADD(HOUR, 7, CAST(CAST(CheckInDate AS DATE) AS DATETIME2)) > CreatedAt
                        THEN DATEADD(HOUR, 7, CAST(CAST(CheckInDate AS DATE) AS DATETIME2))
                        ELSE CreatedAt
                    END)
                WHERE CheckInDeadlineUtc = '0001-01-01T00:00:00';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "CheckInDeadlineUtc",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "HoldExtensionMinutes",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "HoldNote",
                table: "Bookings");
        }
    }
}
