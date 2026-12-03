using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Hotel.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class HardenBookingAuditVipAndIndexes : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_RoomTypes_Code",
                table: "RoomTypes");

            migrationBuilder.DropIndex(
                name: "IX_Rooms_RoomNumber",
                table: "Rooms");

            migrationBuilder.DropIndex(
                name: "IX_RefreshTokens_TokenHash",
                table: "RefreshTokens");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_BookingCode",
                table: "Bookings");

            migrationBuilder.AddColumn<DateTime>(
                name: "CancelledAtUtc",
                table: "Bookings",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CheckedInAtUtc",
                table: "Bookings",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "CheckedOutAtUtc",
                table: "Bookings",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<decimal>(
                name: "VipDiscountPercent",
                table: "Bookings",
                type: "decimal(5,2)",
                precision: 5,
                scale: 2,
                nullable: false,
                defaultValue: 0m);

            migrationBuilder.CreateIndex(
                name: "IX_RoomTypes_Code",
                table: "RoomTypes",
                column: "Code",
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_Rooms_RoomNumber",
                table: "Rooms",
                column: "RoomNumber",
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_TokenHash",
                table: "RefreshTokens",
                column: "TokenHash",
                unique: true,
                filter: "[IsDeleted] = 0");

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_BookingCode",
                table: "Bookings",
                column: "BookingCode",
                unique: true,
                filter: "[IsDeleted] = 0");

            // Backfill CheckedOutAtUtc cho các đơn đã trả phòng trước thời điểm deploy
            migrationBuilder.Sql(@"
UPDATE dbo.Bookings
SET CheckedOutAtUtc = COALESCE(UpdateAt, CreatedAt)
WHERE Status = 4 AND CheckedOutAtUtc IS NULL;
");

            // Backfill VipDiscountPercent cho các đơn đã được hưởng chiết khấu VIP trước deploy
            migrationBuilder.Sql(@"
UPDATE b
SET b.VipDiscountPercent =
    CASE
        WHEN EXISTS (
            SELECT 1 FROM dbo.FolioItems f
            WHERE f.BookingId = b.Id AND f.IsDeleted = 0 AND f.Type = 6 AND f.ReferenceCode = 'VIP10'
        ) THEN 10.00
        ELSE COALESCE((
            SELECT TOP 1
                CAST(ROUND(
                    ABS(f.Amount) * 100.0 / NULLIF(b.PricePerNight * DATEDIFF(DAY, CAST(b.CheckInDate AS DATE), CAST(b.CheckOutDate AS DATE)), 0),
                    2
                ) AS decimal(5,2))
            FROM dbo.FolioItems f
            WHERE f.BookingId = b.Id AND f.IsDeleted = 0 AND f.Type = 6 AND f.ReferenceCode LIKE 'VIP%'
            ORDER BY f.CreatedAt ASC
        ), 0.00)
    END
FROM dbo.Bookings b
WHERE b.VipDiscountPercent = 0
  AND EXISTS (
      SELECT 1 FROM dbo.FolioItems f
      WHERE f.BookingId = b.Id AND f.IsDeleted = 0 AND f.Type = 6 AND f.ReferenceCode LIKE 'VIP%'
  );
");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_RoomTypes_Code",
                table: "RoomTypes");

            migrationBuilder.DropIndex(
                name: "IX_Rooms_RoomNumber",
                table: "Rooms");

            migrationBuilder.DropIndex(
                name: "IX_RefreshTokens_TokenHash",
                table: "RefreshTokens");

            migrationBuilder.DropIndex(
                name: "IX_Bookings_BookingCode",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "CancelledAtUtc",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "CheckedInAtUtc",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "CheckedOutAtUtc",
                table: "Bookings");

            migrationBuilder.DropColumn(
                name: "VipDiscountPercent",
                table: "Bookings");

            migrationBuilder.CreateIndex(
                name: "IX_RoomTypes_Code",
                table: "RoomTypes",
                column: "Code",
                unique: true,
                filter: "Isdeleted = 0");

            migrationBuilder.CreateIndex(
                name: "IX_Rooms_RoomNumber",
                table: "Rooms",
                column: "RoomNumber",
                unique: true,
                filter: "Isdeleted = 0");

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_TokenHash",
                table: "RefreshTokens",
                column: "TokenHash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Bookings_BookingCode",
                table: "Bookings",
                column: "BookingCode",
                unique: true,
                filter: "Isdeleted = 0");
        }
    }
}
